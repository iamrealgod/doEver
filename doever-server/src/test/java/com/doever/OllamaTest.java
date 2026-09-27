package com.doever;

import com.doever.service.AiService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.client.AutoConfigureMockRestServiceServer;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.MockServerRestClientCustomizer;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@Import(TestDatabase.class)
@SpringBootTest(properties = {"ai.provider=ollama", "ai.deepseek.api-key=cloud-only"})
@ActiveProfiles("test")
@AutoConfigureMockRestServiceServer
class OllamaTest {
    @Test
    void usesOnlyOllamaSettings(@Autowired AiService ai, @Autowired MockServerRestClientCustomizer mocks) {
        for (var server : mocks.getServers().values()) {
            server.expect(requestTo("http://127.0.0.1:11434/v1/chat/completions"))
                    .andExpect(headerList("Authorization", org.hamcrest.Matchers.contains("Bearer ollama")))
                    .andExpect(jsonPath("$.model").value("qwen3.5:9b-q4_K_M"))
                    .andRespond(withSuccess("""
                            {"id":"local","model":"qwen3.5:9b-q4_K_M","created":1,"object":"chat.completion",
                             "choices":[{"index":0,"message":{"role":"assistant","content":"ok"},"finish_reason":"stop"}]}
                            """, MediaType.APPLICATION_JSON));
        }
        assertEquals("ok", ai.chat("hello"));
    }
}
