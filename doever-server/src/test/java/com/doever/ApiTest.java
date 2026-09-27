package com.doever;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Import(TestDatabase.class)
@SpringBootTest(properties = "ai.deepseek.api-key=")
@ActiveProfiles("test")
@AutoConfigureMockMvc
class ApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    @Test
    void runsWithoutKey(@Autowired AiService ai) {
        var error = assertThrows(BusinessException.class, () -> ai.chat("hello"));
        assertEquals(ErrorCode.AI_UNAVAILABLE, error.error);
    }

    @Test
    void contract() throws Exception {
        mvc.perform(get("/api/test").header("X-Trace-Id", "trace-123"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Trace-Id", "trace-123"))
                .andExpect(jsonPath("$.traceId").value("trace-123"))
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.name").value("DoEver"));
        mvc.perform(get("/api/test?mode=error"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(10001))
                .andExpect(jsonPath("$.traceId").isNotEmpty());
        mvc.perform(get("/api/test?mode=invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(40000));
    }

    @Test
    void keepsLongPrecision() throws Exception {
        assertEquals("[\"9223372036854775807\"]", mapper.writeValueAsString(List.of(Long.MAX_VALUE)));
    }
}
