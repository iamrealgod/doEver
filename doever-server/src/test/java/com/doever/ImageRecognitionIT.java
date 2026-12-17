package com.doever;

import com.doever.service.TtsService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.Color;
import java.awt.Font;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest(properties = {"ai.provider=ollama"})
class ImageRecognitionIT {
    @Test
    void readLocalSample(@Autowired MockMvc mvc, @Autowired ObjectMapper mapper, @Autowired TtsService service) throws Exception {
        var image = new BufferedImage(720, 140, BufferedImage.TYPE_INT_RGB);
        var graphics = image.createGraphics();
        graphics.setColor(Color.WHITE);
        graphics.fillRect(0, 0, 720, 140);
        graphics.setColor(Color.BLACK);
        graphics.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 48));
        graphics.drawString("今天读书 2026", 60, 88);
        graphics.dispose();
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(image, "jpeg", bytes);
        String data = Base64.getEncoder().encodeToString(bytes.toByteArray());
        var result = mvc.perform(post("/api/tts/recognize").header("X-TTS-Code", "ocr-test")
                .contentType("application/json").content("{\"image\":\"" + data + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data").value(org.hamcrest.Matchers.matchesPattern("今天读书\\s*2026")))
                .andReturn();
        String text = mapper.readTree(result.getResponse().getContentAsByteArray()).path("data").asText();
        var task = service.submit(TestAccounts.OWNER, text, "male_calm", Map.of());
        for (int i = 0; i < 180 && !"COMPLETED".equals(task.status()); i++) {
            assertNotEquals("FAILED", task.status(), task.error());
            Thread.sleep(1000);
            task = service.status(TestAccounts.OWNER, task.id());
        }
        assertEquals("COMPLETED", task.status());
        assertTrue(task.duration() > 0);
        assertTrue(service.audio(task.audioUrl().substring("/tts/audio/".length())).contentLength() > 0);
    }
}
