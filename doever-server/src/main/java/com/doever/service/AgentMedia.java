package com.doever.service;

import com.aliyun.oss.*;
import com.aliyun.oss.common.auth.DefaultCredentialProvider;
import com.aliyun.oss.common.comm.SignVersion;
import com.aliyun.oss.model.*;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.*;
import jakarta.annotation.PreDestroy;
import java.net.URI;
import java.nio.file.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.core.env.Environment;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import static com.doever.common.ErrorCode.*;

@Service
@EnableScheduling
public class AgentMedia {
    private final AgentAccess access;
    private final AgentStore db;
    private final AgentModels models;
    private final OSS oss;
    private final String bucket;

    @Autowired
    public AgentMedia(AgentAccess access, AgentStore db, AgentModels models, Environment env) {
        this(access, db, models, env.getProperty("agent.bucket", ""), createClient(env));
    }

    AgentMedia(AgentAccess access, AgentStore db, AgentModels models, String bucket, OSS oss) {
        this.access = access;
        this.db = db;
        this.models = models;
        this.bucket = bucket;
        this.oss = oss;
    }

    private static OSS createClient(Environment env) {
        String bucket = env.getProperty("agent.bucket", "");
        String region = env.getRequiredProperty("oss.region");
        String id = env.getProperty("oss.access-key-id", "");
        String secret = env.getProperty("oss.access-key-secret", "");
        var config = new ClientBuilderConfiguration();
        config.setSignatureVersion(SignVersion.V4);
        config.setConnectionTimeout(5000);
        config.setSocketTimeout(60000);
        return bucket.isBlank() || region.isBlank() || id.isBlank() || secret.isBlank()
                ? null : OSSClientBuilder.create()
                .endpoint("https://oss-" + region + ".aliyuncs.com").region(region)
                .credentialsProvider(new DefaultCredentialProvider(id, secret)).clientConfiguration(config).build();
    }

    @PreDestroy
    void close() {
        if (oss != null) oss.shutdown();
    }

    public ObjectNode retention() {
        var policy = db.get("", "settings", "days");
        if (policy.isEmpty()) policy.put("image", 90).put("video", 30);
        return policy;
    }

    private Instant until(ObjectNode job, ObjectNode policy) {
        return Instant.parse(job.path("finished").asText()).plus(policy.path(job.path("kind").asText()).asInt(), ChronoUnit.DAYS);
    }

    public List<ObjectNode> works(String owner) {
        var jobs = db.list(owner, "work");
        var policy = retention();
        for (var job : jobs) {
            job.remove(List.of("owner", "task"));
            if (job.path("status").asText().equals("ready")) {
                var expiry = until(job, policy);
                job.put("expires", expiry.toString());
                if (!expiry.isAfter(Instant.now())) job.put("status", "expired");
            }
        }
        return jobs;
    }

    private String path(ObjectNode job) {
        return "agent/" + job.path("owner").asText() + "/" + job.path("id").asText()
                + (video(job) ? ".mp4" : ".png");
    }

    public String url(String owner, String id, boolean download) {
        var job = db.get(owner, "work", id);
        if (oss == null || !"ready".equals(job.path("status").asText())) throw new BusinessException(AGENT_STORAGE);
        Instant expires = until(job, retention());
        if (!expires.isAfter(Instant.now())) throw new BusinessException(AGENT_STORAGE);
        var request = new GeneratePresignedUrlRequest(bucket, path(job));
        request.setExpiration(Date.from(Collections.min(List.of(expires, Instant.now().plusSeconds(600)))));
        if (download) {
            var headers = new ResponseHeaderOverrides();
            headers.setContentDisposition("attachment");
            request.setResponseHeaders(headers);
        }
        return oss.generatePresignedUrl(request).toString();
    }

    public synchronized String submit(String code, String owner, ObjectNode job) {
        String id = job.path("id").asText();
        if (!db.get(owner, "work", id).isEmpty()) return id;
        String kind = job.path("kind").asText();
        String model = job.path("model").asText();
        models.require(model, kind);
        if (oss == null) throw new BusinessException(AGENT_STORAGE);
        if (video(job) && job.path("ratio").asText().equals("square")) throw new BusinessException(INVALID_INPUT);
        access.charge(code, model, kind);
        job.put("owner", owner).put("created", Instant.now().toString()).put("status", "queued");
        db.put(owner, "work", id, job);
        return id;
    }

    private boolean video(ObjectNode job) {
        return "video".equals(job.path("kind").asText());
    }

    private Instant nextCleanup = Instant.EPOCH;

    @Scheduled(fixedDelay = 5000)
    void process() {
        if (oss == null) return;
        var policy = retention();
        boolean cleanup = !Instant.now().isBefore(nextCleanup);
        if (cleanup) nextCleanup = Instant.now().plusSeconds(3600);
        var jobs = db.pendingWorks(cleanup);
        Collections.reverse(jobs);
        for (var job : jobs) {
            String owner = job.path("owner").asText();
            String id = job.path("id").asText();
            String status = job.path("status").asText();
            try {
                switch (status) {
                    case "ready" -> {
                        if (until(job, policy).isAfter(Instant.now())) continue;
                        oss.deleteObject(bucket, path(job));
                        job.put("status", "expired");
                    }
                    case "queued" -> {
                        db.put(owner, "work", id, job.put("started", Instant.now().toString()).put("status", "sending"));
                        start(job);
                    }
                    case "sending" -> job.put("status", "failed");
                    case "running" -> {
                        if (Instant.parse(job.path("created").asText()).plusSeconds(7200).isBefore(Instant.now())) {
                            job.put("status", "failed");
                        } else if (!poll(job)) continue;
                    }
                    default -> { continue; }
                }
            } catch (Exception ex) {
                if (status.equals("ready") || status.equals("running")) continue;
                job.put("status", "failed");
            }
            db.put(owner, "work", id, job);
        }
    }

    private void start(ObjectNode job) throws Exception {
        boolean video = video(job);
        String size = switch (job.path("ratio").asText()) {
            case "portrait" -> video ? "720*1280" : "960*1696";
            case "wide" -> video ? "1280*720" : "1696*960";
            default -> "1328*1328";
        };
        String url = models.dash + "/api/v1/services/aigc/" + (video
                ? "video-generation/video-synthesis" : "multimodal-generation/generation");
        var post = models.http.post().uri(url).header("Authorization", "Bearer " + models.key);
        if (video) post.header("X-DashScope-Async", "enable");
        var request = JsonNodeFactory.instance.objectNode().put("model", job.path("model").asText());
        String prompt = job.path("prompt").asText();
        var params = request.putObject("parameters").put("size", size).put("prompt_extend", false);
        if (video) {
            params.put("duration", 5);
            request.putObject("input").put("prompt", prompt);
        } else {
            params.put("n", 1);
            request.putObject("input").putArray("messages").addObject().put("role", "user")
                    .putArray("content").addObject().put("text", prompt);
        }
        JsonNode output = post.body(request).retrieve().body(JsonNode.class).path("output");
        if (video) {
            String task = output.path("task_id").asText("");
            if (task.isBlank()) throw new BusinessException(AGENT_MODEL);
            job.put("task", task).put("status", "running");
        } else {
            upload(job, output.at("/choices/0/message/content/0/image").asText());
        }
    }

    private boolean poll(ObjectNode job) throws Exception {
        var output = models.http.get().uri(models.dash + "/api/v1/tasks/{task}", job.path("task").asText())
                .header("Authorization", "Bearer " + models.key).retrieve().body(JsonNode.class).path("output");
        switch (output.path("task_status").asText()) {
            case "SUCCEEDED" -> upload(job, output.path("video_url").asText());
            case "FAILED", "CANCELED", "UNKNOWN" -> job.put("status", "failed");
            default -> { return false; }
        }
        return true;
    }

    private void upload(ObjectNode job, String source) throws Exception {
        URI uri = URI.create(source);
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || !uri.getHost().endsWith(".aliyuncs.com"))
            throw new BusinessException(AGENT_STORAGE);
        db.put(job.path("owner").asText(), "work", job.path("id").asText(),
                job.put("archiving", true));
        Path temp = Files.createTempFile("agent-", ".media");
        try {
            models.http.get().uri(uri).exchange((req, res) -> {
                if (!res.getStatusCode().is2xxSuccessful()) throw new BusinessException(AGENT_STORAGE);
                Files.copy(res.getBody(), temp, StandardCopyOption.REPLACE_EXISTING);
                return null;
            });
            var metadata = new ObjectMetadata();
            metadata.setContentType(video(job) ? "video/mp4" : "image/png");
            metadata.setObjectAcl(CannedAccessControlList.Private);
            oss.putObject(bucket, path(job), temp.toFile(), metadata);
            job.put("status", "ready").put("finished", Instant.now().toString());
        } finally {
            Files.deleteIfExists(temp);
        }
    }
}
