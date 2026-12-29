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
import java.io.IOException;
import javax.imageio.ImageIO;
import org.springframework.web.multipart.MultipartFile;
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
            job.remove(List.of("owner", "task", "design", "negativePrompt", "optimizedPrompt"));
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

    public String submit(String code, String owner, ObjectNode job) {
        return submit(code, owner, job, null, null);
    }

    public synchronized String retry(String code, String owner, ObjectNode retry) {
        if (!db.get(owner, "work", retry.path("id").asText()).isEmpty()) return retry.path("id").asText();
        var old = db.get(owner, "work", retry.path("retryOf").asText());
        if (!Set.of("ready", "failed", "expired").contains(old.path("status").asText()))
            throw new BusinessException(INVALID_INPUT);
        if (old.path("materialsExpired").asBoolean() || (old.hasNonNull("reference")
                && !until(old, retention()).isAfter(Instant.now())))
            throw new BusinessException(AGENT_REFERENCE_EXPIRED);
        for (var field : List.of("kind", "model", "ratio", "prompt", "resolution", "background", "duration",
                "reference", "lastFrame", "aspect", "design")) {
            if (old.hasNonNull(field)) retry.set(field, old.get(field));
        }
        return submit(code, owner, retry);
    }

    public synchronized String submit(String code, String owner, ObjectNode job,
                                      MultipartFile reference, MultipartFile lastFrame) {
        String id = job.path("id").asText();
        if (!db.get(owner, "work", id).isEmpty()) return id;
        String kind = job.path("kind").asText();
        String model = job.path("model").asText();
        models.require(model, kind);
        if (oss == null) throw new BusinessException(AGENT_STORAGE);
        job.remove(List.of("resolution", "background", "duration", "position").stream()
                .filter(field -> job.path(field).isNull()).toList());
        job.put("owner", owner);
        if (reference != null) job.put("reference", id);
        if (lastFrame != null) job.put("lastFrame", id);
        AgentGeneration.validate(job);
        if (job.hasNonNull("reference")) {
            access.checkQuota(code, model, kind, false);
            try {
                saveInput(job, "reference", reference);
                if (job.hasNonNull("lastFrame")) saveInput(job, "lastFrame", lastFrame);
            } catch (Exception ex) {
                deleteInputs(job);
                if (ex instanceof BusinessException error) throw error;
                throw new BusinessException(AGENT_STORAGE);
            }
        }
        try {
            access.charge(code, model, kind);
            if (!job.hasNonNull("design")) {
                job.set("design", CreativeDesign.design(job, AgentGeneration.capability(model).negativePrompt()));
            }
            job.put("created", Instant.now().toString()).put("status", "queued");
            db.put(owner, "work", id, job);
        } catch (RuntimeException ex) {
            deleteInputs(job);
            throw ex;
        }
        return id;
    }

    private String inputPath(ObjectNode job, String id, String slot) {
        return "agent/" + job.path("owner").asText() + "/" + id + "/" + slot;
    }

    private void saveInput(ObjectNode job, String slot, MultipartFile file) throws IOException {
        String key = inputPath(job, job.path("id").asText(), slot);
        if (file == null) {
            oss.copyObject(bucket, inputPath(job, job.path("retryOf").asText(), slot), bucket, key);
            job.put(slot, job.path("id").asText());
            return;
        }
        if (file.isEmpty() || file.getSize() > 5 * 1024 * 1024) throw new BusinessException(AGENT_REFERENCE);
        var metadata = new ObjectMetadata();
        try (var bytes = file.getInputStream(); var stream = ImageIO.createImageInputStream(bytes)) {
            var readers = ImageIO.getImageReaders(stream);
            if (!readers.hasNext()) throw new BusinessException(AGENT_REFERENCE);
            var reader = readers.next();
            try {
                reader.setInput(stream);
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                double aspect = (double) width / height;
                if (!Set.of("png", "jpeg").contains(format) || Math.min(width, height) < 360
                        || Math.max(width, height) > 4096 || aspect < 0.25 || aspect > 4)
                    throw new BusinessException(AGENT_REFERENCE);
                reader.read(0);
                if (slot.equals("reference") && !job.hasNonNull("aspect")) job.put("aspect", aspect);
                metadata.setContentType("image/" + format);
            } finally {
                reader.dispose();
            }
        } catch (IOException ex) {
            throw new BusinessException(AGENT_REFERENCE);
        }
        metadata.setObjectAcl(CannedAccessControlList.Private);
        metadata.setContentLength(file.getSize());
        try (var stream = file.getInputStream()) {
            oss.putObject(bucket, key, stream, metadata);
        }
    }

    private void deleteInputs(ObjectNode job) {
        for (String slot : List.of("reference", "lastFrame")) {
            if (job.hasNonNull(slot)) oss.deleteObject(bucket, inputPath(job, job.path("id").asText(), slot));
        }
    }

    private String signedInput(ObjectNode job, String slot) {
        if (!job.hasNonNull(slot)) return null;
        String key = inputPath(job, job.path("id").asText(), slot);
        return oss.generatePresignedUrl(bucket, key, Date.from(Instant.now().plusSeconds(3600))).toString();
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
                    case "failed", "ready" -> {
                        if (until(job, policy).isAfter(Instant.now())) continue;
                        if (job.hasNonNull("reference")) {
                            deleteInputs(job);
                            job.remove(List.of("reference", "lastFrame"));
                            job.put("materialsExpired", true);
                        }
                        if (status.equals("ready")) {
                            oss.deleteObject(bucket, path(job));
                            job.put("status", "expired");
                        }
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
                if (!status.equals("queued")) continue;
                job.put("status", "failed");
            }
            if ("failed".equals(job.path("status").asText()) && !job.hasNonNull("finished")) {
                job.put("finished", Instant.now().toString());
            }
            db.put(owner, "work", id, job);
        }
    }

    private void start(ObjectNode job) throws Exception {
        boolean video = video(job);
        if (!job.hasNonNull("design")) {
            AgentGeneration.validate(job);
            job.set("design", CreativeDesign.design(job, AgentGeneration.capability(job.path("model").asText()).negativePrompt()));
        }
        var input = job.deepCopy();
        var design = job.path("design");
        input.set("optimizedPrompt", design.path("optimizedPrompt"));
        if (design.hasNonNull("negativePrompt")) input.set("negativePrompt", design.get("negativePrompt"));
        String reference = signedInput(job, "reference");
        var request = AgentGeneration.request(input, video ? null : reference, video ? reference : null,
                signedInput(job, "lastFrame"));
        String url = models.dash + "/api/v1/services/aigc/" + (video
                ? "video-generation/video-synthesis" : "multimodal-generation/generation");
        var post = models.http.post().uri(url).header("Authorization", "Bearer " + models.key);
        if (video) post.header("X-DashScope-Async", "enable");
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
            if ("transparent".equals(job.path("background").asText())) {
                TransparentBackground.apply(temp, job.at("/design/constraints/chromaKey").asText());
            }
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
