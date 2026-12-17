package com.doever;

import com.doever.service.SpeechAnalysis;
import com.doever.service.TranscriptionService;
import com.doever.service.TtsService;
import java.awt.Color;
import java.awt.Font;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

// Explicit opt-in only. Uses a synthetic sample and paid cloud calls, never uploads to OSS.
@ActiveProfiles("dev")
@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest(properties = {"tts.local-dir=", "oss.local=true",
        "dashscope.enabled=true", "ai.provider=deepseek"})
class CloudSpeechIT {
    @Test
    void qwenOnly(@Autowired TestAccounts accounts, @Autowired TtsService speech, @Autowired com.doever.service.TtsAccess access) throws Exception {
        String code = accounts.create("合成联调", 1, 1, 1);
        String owner = access.require(code);
        var task = speech.submit(owner, "你好，今天读书。", "female_clear", Map.of());
        for (int i = 0; i < 150 && !"COMPLETED".equals(task.status()); i++) {
            assertNotEquals("FAILED", task.status(), task.error());
            Thread.sleep(1000);
            task = speech.status(owner, task.id());
        }
        assertEquals("COMPLETED", task.status());
        assertTrue(task.duration() > 0);
        assertTrue(speech.audio(task.audioUrl().substring("/tts/audio/".length())).contentLength() > 0);
        assertEquals(task.id(), speech.submit(owner, task.text(), task.voiceId(), Map.of()).id());
        assertEquals(1, access.quota(owner).usedUses());
        assertEquals(task.duration(), access.quota(owner).usedSeconds());
    }

    @Test
    void roundTrip(@Autowired SpeechAnalysis analysis, @Autowired TtsService speech,
                   @Autowired TranscriptionService transcription) throws Exception {
        var image = new BufferedImage(900, 160, BufferedImage.TYPE_INT_RGB);
        var graphics = image.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 900, 160);
        graphics.setColor(Color.BLACK);
        graphics.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 50));
        graphics.drawString("今天读书，让我们一起学习。", 32, 95);
        graphics.dispose();
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "png", bytes);
        String text = analysis.recognize(Base64.getEncoder().encodeToString(bytes.toByteArray()));
        assertTrue(text.contains("一起学习"));
        var task = speech.submit(TestAccounts.OWNER, text, "male_calm", Map.of());
        for (int i = 0; i < 180 && !"COMPLETED".equals(task.status()); i++) {
            assertNotEquals("FAILED", task.status(), task.error());
            Thread.sleep(1000);
            task = speech.status(TestAccounts.OWNER, task.id());
        }
        assertEquals("COMPLETED", task.status());
        assertFalse(task.fallback());
        var mp3 = speech.audio(task.audioUrl().substring("/tts/audio/".length())).getContentAsByteArray();
        assertTrue(transcription.transcribe(Base64.getEncoder().encodeToString(mp3)).contains("一起学习"));
        assertEquals(task.id(), speech.submit(TestAccounts.OWNER, text, "male_calm", Map.of()).id());
    }
}
