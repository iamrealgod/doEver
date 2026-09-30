package com.doever.service;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.springframework.stereotype.Component;

interface AgentSearch {
    JsonNode search(String query);
}

@Component
class BailianSearch implements AgentSearch {
    private final AgentModels models;

    BailianSearch(AgentModels models) {
        this.models = models;
    }

    public JsonNode search(String query) {
        if (models.key.isBlank()) throw new IllegalStateException();
        var options = Map.of("forced_search", true, "enable_source", true);
        var body = Map.of("model", "qwen-plus", "input", Map.of("prompt", query),
                "parameters", Map.of("enable_search", true, "search_options", options,
                        "enable_thinking", false, "result_format", "text"));
        return models.http.post().uri(models.dash + "/api/v1/services/aigc/text-generation/generation")
                .headers(h -> h.setBearerAuth(models.key)).body(body)
                .retrieve().body(JsonNode.class).path("output");
    }
}
