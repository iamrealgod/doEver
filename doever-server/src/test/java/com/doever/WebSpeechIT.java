package com.doever;

import com.doever.service.TtsService;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest
@ActiveProfiles("test")
class WebSpeechIT {
    @Autowired TtsService service;

    @Test
    void narratesPublicArticle() throws Exception {
        var task = service.submitWeb(TestAccounts.OWNER, "https://www.iana.org/help/example-domains", "male_calm", Map.of());
        for (int i = 0; i < 600 && !"COMPLETED".equals(task.status()); i++) {
            assertNotEquals("FAILED", task.status(), task.error());
            Thread.sleep(1000);
            task = service.status(TestAccounts.OWNER, task.id());
        }
        assertEquals("COMPLETED", task.status());
        assertTrue(task.text().contains("域名"));
        assertTrue(task.duration() > 0);
        assertTrue(service.audio(task.audioUrl().substring("/tts/audio/".length())).contentLength() > 0);
    }
}
