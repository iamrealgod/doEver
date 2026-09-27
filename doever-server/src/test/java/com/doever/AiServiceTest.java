package com.doever;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.AiService;
import java.net.SocketTimeoutException;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.client.AutoConfigureMockRestServiceServer;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.MockServerRestClientCustomizer;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.test.web.client.ResponseCreator;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@Import(TestDatabase.class)
@SpringBootTest(properties = {"ai.deepseek.api-key=test-key", "ai.deepseek.base-url=https://mock.invalid"})
@ActiveProfiles("test")
@AutoConfigureMockRestServiceServer
class AiServiceTest {
    @Autowired AiService ai;
    @Autowired MockServerRestClientCustomizer mocks;

    private ResponseCreator reply(String text) {
        return withSuccess("""
                {"id":"test","model":"deepseek-flash","created":1,"object":"chat.completion",
                 "choices":[{"index":0,"message":{"role":"assistant","content":"%s"},"finish_reason":"stop"}]}
                """.formatted(text), MediaType.APPLICATION_JSON);
    }

    @Test
    void chat() {
        for (MockRestServiceServer server : mocks.getServers().values()) {
            server.expect(requestTo("https://mock.invalid/chat/completions"))
                    .andExpect(header("X-Trace-Id", "ai-test"))
                    .andExpect(header("Authorization", "Bearer test-key"))
                    .andExpect(jsonPath("$.model").value("deepseek-flash"))
                    .andExpect(jsonPath("$.messages[0].role").value("system"))
                    .andExpect(jsonPath("$.messages[0].content").value("brief"))
                    .andExpect(jsonPath("$.messages[1].content").value("{hello}"))
                    .andRespond(reply("ok"));
            server.expect(anything()).andExpect(jsonPath("$.messages.length()").value(1))
                    .andRespond(reply("hello"));
            server.expect(anything()).andRespond(reply(" "));
            server.expect(anything()).andRespond(withServerError().body("sensitive-upstream-detail"));
            server.expect(anything()).andRespond(withException(new SocketTimeoutException()));
        }
        try (var ignored = MDC.putCloseable("traceId", "ai-test")) {
            assertEquals("ok", ai.chat("brief", "{hello}"));
        }
        assertEquals("hello", ai.chat("hello"));
        assertError(" ", ErrorCode.INVALID_INPUT);
        assertError("hello", ErrorCode.AI_EMPTY);
        assertError("hello", ErrorCode.AI_FAILED);
        assertError("hello", ErrorCode.AI_TIMEOUT);
    }

    private void assertError(String message, ErrorCode expected) {
        var error = assertThrows(BusinessException.class, () -> ai.chat(message));
        assertEquals(expected, error.error);
    }
}
