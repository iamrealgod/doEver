package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.doever.common.ApiResponse;
import java.net.URI;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.*;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.core.env.Environment;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import static com.doever.common.ErrorCode.*;

@Service
public class AgentModels {
    public record Model(String id, String name, String kind, boolean ready) {
        @JsonProperty
        public AgentGeneration.Capability capability() {
            return AgentGeneration.capability(id);
        }
    }
    private final Environment env;
    private final AgentStore db;
    final RestClient http;
    final String dash;
    final String key;

    public AgentModels(Environment env, RestClient client, AgentStore db) {
        this.env = env;
        this.db = db;
        dash = env.getProperty("agent.dash-url", "https://dashscope.aliyuncs.com");
        key = env.getProperty("dashscope.api-key", "");
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(6)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(Duration.ofSeconds(180));
        http = client.mutate().requestFactory(factory).build();
    }

    public List<Model> models() {
        var choices = new ArrayList<>(List.of(
                new Model("deepseek", "DeepSeek", "chat", !env.getProperty("ai.deepseek.api-key", "").isBlank()),
                new Model("qwen-plus", "千问 Plus", "chat", !key.isBlank()),
                new Model("qwen-flash", "千问 Flash", "chat", !key.isBlank()),
                new Model("ollama", "站主 Ollama", "chat", true),
                new Model("local", "我的 Ollama", "chat", true),
                new Model("qwen-image-2.0-pro", "Qwen Image", "image", !key.isBlank()),
                new Model("wan2.6-t2i", "万相 2.6", "image", !key.isBlank()),
                new Model("wan2.6-t2v", "万相 2.6", "video", !key.isBlank()),
                new Model("wan2.7-t2v", "万相 2.7 文生视频", "video", !key.isBlank()),
                new Model("wan2.7-i2v-2026-04-25", "万相 2.7 图生视频", "video", !key.isBlank())));
        for (var model : db.list("", "model")) {
            choices.add(new Model(model.path("id").asText(), model.path("name").asText(), "chat",
                    model.path("enabled").asBoolean()));
        }
        if (env.getProperty("agent.cloud-only", Boolean.class, false)) {
            choices.removeIf(m -> m.id.equals("ollama") || m.id.equals("local"));
        }
        return choices;
    }

    public void require(String id, String kind) {
        if (models().stream().noneMatch(m -> m.id.equals(id) && m.kind.equals(kind) && m.ready))
            throw new BusinessException(AGENT_MODEL);
    }

    private boolean trusted(String host) {
        return Arrays.asList(env.getProperty("agent.custom-hosts", "").split(",")).contains(host);
    }

    public void save(String id, String name, String url, String model, String secret, boolean enabled) {
        URI endpoint;
        try {
            endpoint = URI.create(url);
        } catch (Exception e) {
            throw new BusinessException(INVALID_INPUT);
        }
        if (!"https".equals(endpoint.getScheme()) || endpoint.getHost() == null || endpoint.getUserInfo() != null
                || endpoint.getQuery() != null || endpoint.getFragment() != null || endpoint.getPort() != -1
                || !trusted(endpoint.getHost()))
            throw new BusinessException(INVALID_INPUT);
        var data = db.get("", "model", id);
        if (secret.isBlank() && !url.equals(data.path("url").asText())) throw new BusinessException(INVALID_INPUT);
        if (!secret.isBlank()) data.put("secret", crypt(secret, id, true));
        db.put("", "model", id, data.put("id", id).put("name", name).put("url", url)
                .put("model", model).put("enabled", enabled));
    }

    private String crypt(String text, String id, boolean encrypt) {
        try {
            byte[] master = Base64.getDecoder().decode(env.getRequiredProperty("agent.encryption-key"));
            if (master.length != 32) throw new BusinessException(AGENT_STORAGE);
            var cipher = Cipher.getInstance("AES/GCM/NoPadding");
            var parts = text.split(":", 2);
            byte[] nonce = encrypt ? new byte[12] : Base64.getDecoder().decode(parts[0]);
            if (encrypt) new SecureRandom().nextBytes(nonce);
            cipher.init(encrypt ? Cipher.ENCRYPT_MODE : Cipher.DECRYPT_MODE, new SecretKeySpec(master, "AES"),
                    new GCMParameterSpec(128, nonce));
            cipher.updateAAD(id.getBytes(StandardCharsets.UTF_8));
            if (!encrypt) return new String(cipher.doFinal(Base64.getDecoder().decode(parts[1])), StandardCharsets.UTF_8);
            return Base64.getEncoder().encodeToString(nonce) + ":"
                    + Base64.getEncoder().encodeToString(cipher.doFinal(text.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new BusinessException(AGENT_MODEL);
        }
    }

    public record Chunk(String phase, String text) {}
    private record Target(String endpoint, String model, String token) {}

    private Target target(String id) {
        String endpoint = dash + "/compatible-mode/v1/chat/completions";
        String model = id;
        String token = key;
        if (id.equals("ollama") || id.equals("deepseek")) {
            String prefix = "ai." + id + ".";
            endpoint = env.getProperty(prefix + "base-url") + env.getProperty(prefix + "completions-path");
            model = env.getProperty(prefix + "model");
            token = env.getProperty(prefix + "api-key");
        } else if (id.startsWith("custom-")) {
            var config = db.get("", "model", id);
            endpoint = config.path("url").asText().replaceAll("/+$", "") + "/chat/completions";
            if (!trusted(URI.create(endpoint).getHost())) throw new BusinessException(AGENT_MODEL);
            model = config.path("model").asText();
            token = crypt(config.path("secret").asText(), id, false);
        }
        return new Target(endpoint, model, token);
    }

    private RestClient.RequestBodySpec post(Target target) {
        return http.post().uri(URI.create(target.endpoint)).header("Authorization", "Bearer " + target.token);
    }

    JsonNode plan(String id, List<?> messages) {
        var target = target(id);
        Map<String, Object> body = new HashMap<>();
        body.put("model", target.model);
        body.put("messages", messages);
        body.put("stream", false);
        body.put("max_tokens", 600);
        body.put("response_format", Map.of("type", "json_object"));
        if (id.startsWith("qwen-")) body.put("enable_thinking", false);
        if (id.equals("deepseek") && deepSeekThinking()) body.put("thinking", Map.of("type", "disabled"));
        return post(target).body(body).retrieve().body(JsonNode.class);
    }

    public String chat(String id, List<?> messages) {
        var target = target(id);
        try {
            var response = post(target).body(Map.of("model", target.model, "messages", messages, "stream", false))
                    .retrieve().body(JsonNode.class);
            String result = response.at("/choices/0/message/content").asText("");
            if (!result.isBlank()) return result;
        } catch (RuntimeException ignored) {
            // Provider exceptions can contain secrets and user messages.
        }
        throw new BusinessException(AGENT_MODEL);
    }

    public boolean deepSeekThinking() {
        return Set.of("deepseek-flash", "deepseek-v4-pro", "deepseek-v4-flash")
                .contains(env.getProperty("ai.deepseek.model", ""));
    }

    public Map<String, Object> ollamaInfo() {
        require("ollama", "chat");
        var target = target("ollama");
        try {
            var info = post(new Target(env.getProperty("ai.ollama.base-url") + "/api/show", target.model, target.token))
                    .body(Map.of("model", target.model)).retrieve().body(JsonNode.class);
            boolean supports = false;
            for (var capability : info.path("capabilities")) {
                if ("thinking".equals(capability.asText())) supports = true;
            }
            return Map.of("name", target.model, "thinking", supports);
        } catch (RuntimeException ex) {
            throw new BusinessException(AGENT_MODEL);
        }
    }

    static void frame(OutputStream out, ObjectMapper json, String trace, Chunk data) throws IOException {
        ApiResponse<Chunk> response = data == null
                ? new ApiResponse<>(AGENT_MODEL.code, AGENT_MODEL.message, null, trace)
                : new ApiResponse<>(0, "成功", data, trace);
        out.write(json.writeValueAsBytes(response));
        out.write('\n');
        out.flush();
    }

    public void stream(String id, List<?> messages, boolean thinking, OutputStream out,
                       ObjectMapper json, String trace) throws IOException {
        boolean nativeChat = id.equals("ollama");
        try {
            var target = target(id);
            Map<String, Object> body = new HashMap<>();
            body.put("model", target.model);
            body.put("messages", messages);
            body.put("stream", true);
            if (nativeChat) {
                target = new Target(env.getProperty("ai.ollama.base-url") + "/api/chat", target.model, target.token);
                if (target.model.startsWith("gpt-oss")) body.put("think", thinking ? "high" : "low");
                else body.put("think", thinking);
            } else if (id.equals("deepseek") && deepSeekThinking()) {
                body.put("thinking", Map.of("type", thinking ? "enabled" : "disabled"));
            } else if (id.equals("qwen-plus") || id.equals("qwen-flash")) {
                body.put("enable_thinking", thinking);
            }
            post(target).body(body).exchange((request, response) -> {
                if (!response.getStatusCode().is2xxSuccessful()) throw new BusinessException(AGENT_MODEL);
                frame(out, json, trace, new Chunk("connected", ""));
                try (var reader = new BufferedReader(new InputStreamReader(response.getBody(), StandardCharsets.UTF_8))) {
                    relay(reader, nativeChat, out, json, trace);
                }
                return null;
            });
        } catch (RuntimeException ex) {
            frame(out, json, trace, null);
        }
    }

    // Only forward final answer deltas. Provider reasoning never enters conversation history.
    static void relay(BufferedReader reader, boolean nativeChat, OutputStream out,
                      ObjectMapper json, String trace) throws IOException {
        boolean thinking = false;
        boolean answered = false;
        boolean completed = false;
        long lastWrite = System.nanoTime();
        String line;
        while ((line = reader.readLine()) != null) {
            if (line.isBlank()) continue;
            if (!nativeChat) {
                if (!line.startsWith("data:")) continue;
                line = line.substring(5).trim();
                if ("[DONE]".equals(line)) {
                    completed = true;
                    break;
                }
            }
            var event = json.readTree(line);
            if (event.hasNonNull("error")) throw new BusinessException(AGENT_MODEL);
            var delta = nativeChat ? event.path("message") : event.at("/choices/0/delta");
            if (!thinking && !answered && !delta.path(nativeChat ? "thinking" : "reasoning_content").asText("").isEmpty()) {
                thinking = true;
                lastWrite = System.nanoTime();
                frame(out, json, trace, new Chunk("thinking", ""));
            }
            if (!answered && thinking && System.nanoTime() - lastWrite > 3_000_000_000L) {
                // A heartbeat also lets a client disconnect interrupt long reasoning phases.
                frame(out, json, trace, new Chunk("thinking", ""));
                lastWrite = System.nanoTime();
            }
            var content = delta.path("content").asText("");
            if (!content.isEmpty()) {
                answered = true;
                frame(out, json, trace, new Chunk("answer", content));
            }
            if (nativeChat ? event.path("done").asBoolean() : event.at("/choices/0").hasNonNull("finish_reason")) {
                completed = true;
                break;
            }
        }
        if (!completed || !answered) throw new BusinessException(AGENT_MODEL);
        frame(out, json, trace, new Chunk("done", ""));
    }
}
