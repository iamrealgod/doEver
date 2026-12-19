package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import java.util.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.http.MediaType.TEXT_EVENT_STREAM;
import static org.junit.jupiter.api.Assertions.*;

class AgentStreamTest {
    @Test
    void cloudOnlyRejectsBothLocalModelsEvenForExistingGrants() {
        var env = new MockEnvironment().withProperty("dashscope.api-key", "demo");
        var models = new AgentModels(env, RestClient.create(), org.mockito.Mockito.mock(AgentStore.class));
        models.require("local", "chat");
        models.require("ollama", "chat");
        env.setProperty("agent.cloud-only", "true");
        models.require("qwen-plus", "chat");
        assertThrows(BusinessException.class, () -> models.require("local", "chat"));
        assertThrows(BusinessException.class, () -> models.require("ollama", "chat"));
        assertThrows(BusinessException.class, models::ollamaInfo);
    }

    private String relay(String input, boolean nativeChat) throws Exception {
        var out = new ByteArrayOutputStream();
        AgentModels.relay(new BufferedReader(new StringReader(input)), nativeChat, out, new ObjectMapper(), "test-42");
        return out.toString(StandardCharsets.UTF_8);
    }

    @Test
    void selectsThinkingProtocolForProvider() throws Exception {
        var env = new MockEnvironment().withProperty("ai.deepseek.model", "deepseek-flash")
                .withProperty("ai.deepseek.base-url", "https://example.org")
                .withProperty("ai.deepseek.completions-path", "/chat/completions")
                .withProperty("ai.deepseek.api-key", "test");
        var models = new AgentModels(env, RestClient.create(), null);
        var builder = models.http.mutate();
        var server = MockRestServiceServer.bindTo(builder).build();
        org.springframework.test.util.ReflectionTestUtils.setField(models, "http", builder.build());
        String output = "data: {\"choices\":[{\"delta\":{\"content\":\"ok\"}}]}\n\ndata: [DONE]\n";
        server.expect(requestTo("https://example.org/chat/completions"))
                .andExpect(jsonPath("$.thinking.type").value("enabled")).andExpect(jsonPath("$.stream").value(true))
                .andRespond(withSuccess(output, TEXT_EVENT_STREAM));
        for (boolean enabled : List.of(true, false)) {
            server.expect(requestTo(models.dash + "/compatible-mode/v1/chat/completions"))
                    .andExpect(jsonPath("$.enable_thinking").value(enabled))
                    .andRespond(withSuccess(output, TEXT_EVENT_STREAM));
        }
        for (String id : List.of("deepseek", "qwen-plus", "qwen-flash")) {
            var out = new ByteArrayOutputStream();
            models.stream(id, List.of(Map.of("role", "user", "content", "test")), !id.equals("qwen-flash"),
                    out, new ObjectMapper(), "trace");
            assertTrue(out.toString(StandardCharsets.UTF_8).contains("done"));
        }
        server.verify();
    }

    @Test
    void separatesThinkingFromAnswer() throws Exception {
        var output = relay("""
            : ping
            data: {"choices":[{"delta":{"reasoning_content":"private"}}]}

            data: {"choices":[{"delta":{"content":"你好"}}]}
            data: {"choices":[{"delta":{"content":"世界"}}]}
            data: [DONE]
            """, false);
        assertFalse(output.contains("private"));
        assertTrue(output.contains("thinking"));
        assertEquals(4, output.lines().filter(l -> l.contains("test-42")).count());
        assertTrue(output.indexOf("你好") < output.indexOf("世界"));
        assertTrue(output.contains("done"));
    }

    @Test
    void nativeFinalChunkAndTruncation() throws Exception {
        var output = relay("""
            {"message":{"thinking":"private"},"done":false}
            {"message":{"content":"42"},"done":true}
            """, true);
        assertFalse(output.contains("private"));
        assertTrue(output.contains("\"42\""));
        assertThrows(BusinessException.class, () -> relay("{\"message\":{\"content\":\"partial\"}}", true));
    }
}
