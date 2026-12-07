package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.ResourceAccessException;

@Component
class TwinModel {
    private static final Logger LOG = LoggerFactory.getLogger(TwinModel.class);
    private static final String ENDPOINT = "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
    private final RestClient client;
    private final ObjectMapper json;
    private final String key;
    private final String intentModel;
    private final String answerModel;
    private final int budget;

    TwinModel(RestClient client, ObjectMapper json, @Value("${dashscope.api-key:}") String key,
              @Value("${twin.intent-model}") String intentModel, @Value("${twin.answer-model}") String answerModel,
              @Value("${twin.thinking-budget}") int budget, @Value("${twin.timeout}") Duration timeout) {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(4)).followRedirects(HttpClient.Redirect.NEVER).build());
        factory.setReadTimeout(timeout);
        this.client = client.mutate().requestFactory(factory).build();
        this.json = json;
        this.key = key;
        this.intentModel = intentModel;
        this.answerModel = answerModel;
        this.budget = Math.clamp(budget, 128, 2048);
    }

    JsonNode call(String stage, String system, Object input) {
        boolean planning = stage.equals("intent");
        String model = planning ? intentModel : answerModel;
        if (key.isBlank() || !model.startsWith("qwen-")) throw new BusinessException(ErrorCode.TWIN_MODEL);
        long start = System.nanoTime();
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("model", model);
            body.put("messages", List.of(Map.of("role", "system", "content", system),
                    Map.of("role", "user", "content", json.writeValueAsString(input))));
            body.put("stream", true);
            body.put("stream_options", Map.of("include_usage", true));
            body.put("enable_thinking", planning);
            if (planning) body.put("thinking_budget", budget);
            else body.put("response_format", Map.of("type", "json_object"));
            body.put("temperature", planning ? 0.1 : 0.3);
            body.put("max_tokens", planning ? budget + 550 : 1100);
            for (int attempt = 0; attempt < 2; attempt++) {
                try {
                    JsonNode result = client.post().uri(ENDPOINT).headers(h -> h.setBearerAuth(key)).body(body)
                            .exchange((request, response) -> {
                                if (response.getStatusCode().is2xxSuccessful()) return read(response.getBody(), stage, start);
                                int status = response.getStatusCode().value();
                                LOG.warn("twin stage={} status={}", stage, status);
                                if (status == 502 || status == 503 || status == 504) return null;
                                throw new BusinessException(ErrorCode.TWIN_MODEL);
                            });
                    if (result != null) return result;
                } catch (ResourceAccessException incomplete) {
                    if (attempt > 0) throw incomplete;
                    LOG.warn("twin stage={} incomplete, retrying elapsedMs={}", stage, ms(start));
                }
            }
            throw new BusinessException(ErrorCode.TWIN_MODEL);
        } catch (IOException | RuntimeException failure) {
            // 上游异常可能包含原始输入或凭证。
            LOG.warn("twin stage={} failed={} elapsedMs={}", stage, failure.getClass().getSimpleName(), ms(start));
            throw new BusinessException(ErrorCode.TWIN_MODEL);
        }
    }

    JsonNode read(InputStream in, String stage, long start) throws IOException {
        StringBuilder text = new StringBuilder();
        boolean thinking = false;
        boolean finished = false;
        boolean complete = false;
        String model = "unknown";
        long first = -1;
        JsonNode usage = json.createObjectNode();
        try (var reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.startsWith("data:")) continue;
                String data = line.substring(5).strip();
                if (data.equals("[DONE]")) {
                    complete = true;
                    break;
                }
                JsonNode event = json.readTree(data);
                if (event.hasNonNull("error")) throw new IOException();
                if (event.hasNonNull("usage")) usage = event.get("usage");
                if (event.path("model").asText().matches("qwen-[a-zA-Z0-9._-]{1,64}")) model = event.get("model").asText();
                JsonNode choice = event.at("/choices/0");
                var delta = choice.path("delta");
                if (!delta.path("reasoning_content").asText("").isBlank()) thinking = true;
                String content = delta.path("content").asText("");
                if (!content.isEmpty() && first == -1) first = ms(start);
                text.append(content);
                if (text.length() > 8192) throw new IOException();
                if ("stop".equals(choice.path("finish_reason").asText())) finished = true;
            }
        }
        LOG.info("twin stage={} model={} thinking={} inputTokens={} outputTokens={} firstContentMs={} elapsedMs={}",
                stage, model, thinking, usage.path("prompt_tokens").asInt(-1), usage.path("completion_tokens").asInt(-1),
                first, ms(start));
        if (!complete || !finished || text.isEmpty()) throw new IOException();
        String value = text.toString().strip();
        if (value.startsWith("```json") && value.endsWith("```")) value = value.substring(7, value.length() - 3);
        return json.reader().with(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
                .with(DeserializationFeature.FAIL_ON_READING_DUP_TREE_KEY).readTree(value);
    }

    static long ms(long start) {
        return (System.nanoTime() - start) / 1_000_000;
    }
}
