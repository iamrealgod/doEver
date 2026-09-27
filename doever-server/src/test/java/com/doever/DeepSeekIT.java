package com.doever;

import com.doever.service.AiService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertFalse;

// Explicitly run with -Dtest=DeepSeekIT. This request may incur a charge.
@ActiveProfiles("dev")
@Import(TestDatabase.class)
@SpringBootTest(properties = {
        "ai.deepseek.base-url=https://api.deepseek.com",
        "ai.provider=deepseek",
        "ai.deepseek.completions-path=/chat/completions",
        "ai.deepseek.model=deepseek-flash",
        "spring.ai.retry.max-attempts=1"
})
class DeepSeekIT {
    @Test
    void realChat(@Autowired AiService ai) {
        assertFalse(ai.chat("只回复 OK").isBlank());
    }
}
