package com.doever;

import com.doever.service.AiService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Import(TestDatabase.class)
@SpringBootTest(properties = "tts.access-code=test-code")
@ActiveProfiles("test")
@AutoConfigureMockMvc
class TtsTest {
    @TempDir static Path voices;
    static HttpServer server;
    static final CopyOnWriteArrayList<String> requests = new CopyOnWriteArrayList<>();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @MockitoBean AiService ai;
    @MockitoBean com.doever.service.TranscriptionService transcription;
    @MockitoBean com.doever.service.ArticleReader reader;

    @DynamicPropertySource
    static void setup(DynamicPropertyRegistry properties) throws IOException {
        Files.write(voices.resolve("male_calm.wav"), new byte[100]);
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/audio/speech", exchange -> {
            try (exchange) {
                String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                requests.add(exchange.getRequestHeaders().getFirst("X-Trace-Id") + body);
                if (body.contains("模拟失败")) {
                    exchange.sendResponseHeaders(503, -1);
                    return;
                }
                exchange.getResponseHeaders().set("X-Sample-Rate", "24000");
                exchange.getResponseHeaders().set("X-Sample-Format", "s16le");
                exchange.sendResponseHeaders(200, 4800);
                exchange.getResponseBody().write(new byte[4800]);
            }
        });
        server.createContext("/api/chat", exchange -> {
            try (exchange) {
                String input = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                if (input.contains("模型异常")) {
                    exchange.sendResponseHeaders(503, -1);
                    return;
                }
                String content = input.contains("摘录") ? "文章重点" : "这是一篇中文讲稿。";
                byte[] data = new ObjectMapper().writeValueAsBytes(java.util.Map.of("done_reason", "stop",
                        "message", java.util.Map.of("content", content)));
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, data.length);
                exchange.getResponseBody().write(data);
            }
        });
        properties.add("ai.ollama.base-url", () -> "http://127.0.0.1:" + server.getAddress().getPort());
        server.start();
        properties.add("tts.url", () -> "http://127.0.0.1:" + server.getAddress().getPort());
        properties.add("tts.voice-dir", voices::toString);
    }

    @AfterAll
    static void stop() {
        server.stop(0);
    }

    @Test
    void transcribe() throws Exception {
        when(transcription.transcribe("YWJj")).thenReturn("欢迎来到今天的学习时间。");
        when(transcription.transcribe("AAAA")).thenThrow(new com.doever.exception.BusinessException(
                com.doever.common.ErrorCode.ASR_EMPTY));
        mvc.perform(post("/api/tts/transcribe").contentType(MediaType.APPLICATION_JSON)
                .content("{\"audio\":\"YWJj\"}")).andExpect(jsonPath("$.code").value(12001));
        verifyNoInteractions(transcription);
        for (String input : new String[]{"YWJj", "AAAA", ""}) {
            mvc.perform(post("/api/tts/transcribe").header("X-TTS-Code", "test-code")
                    .header("X-Trace-Id", "asr-test").contentType(MediaType.APPLICATION_JSON)
                    .content(mapper.writeValueAsBytes(java.util.Map.of("audio", input))))
                    .andExpect(status().is(input.isEmpty() ? 400 : 200))
                    .andExpect(header().string("X-Trace-Id", "asr-test"))
                    .andExpect(jsonPath("$.traceId").value("asr-test"))
                    .andExpect(jsonPath("$.code").value(input.isEmpty() ? 40000 : input.equals("AAAA") ? 12021 : 0))
                    .andExpect(jsonPath("$.data").value(input.equals("YWJj") ? "欢迎来到今天的学习时间。" : null));
        }
    }

    @Test
    void recognize() throws Exception {
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(8, 8, 1), "png", bytes);
        String image = java.util.Base64.getEncoder().encodeToString(bytes.toByteArray());
        for (String input : new String[]{image, "bad", ""}) {
            mvc.perform(post("/api/tts/recognize").header("X-TTS-Code", "test-code")
                    .header("X-Trace-Id", "ocr-test").contentType(MediaType.APPLICATION_JSON)
                    .content(mapper.writeValueAsBytes(java.util.Map.of("image", input))))
                    .andExpect(status().is(input.isEmpty() ? 400 : 200))
                    .andExpect(header().string("X-Trace-Id", "ocr-test"))
                    .andExpect(jsonPath("$.traceId").value("ocr-test"))
                    .andExpect(jsonPath("$.code").value(input.isEmpty() ? 40000 : input.equals(image) ? 0 : 12015))
                    .andExpect(jsonPath("$.data").value(input.equals(image) ? "这是一篇中文讲稿。" : null));
        }
    }

    @Test
    void contract() throws Exception {
        mvc.perform(get("/api/tts/voices")).andExpect(jsonPath("$.code").value(12001));
        mvc.perform(get("/api/tts/voices").header("X-TTS-Code", "test-code"))
                .andExpect(jsonPath("$.data.length()").value(4));
        mvc.perform(get("/api/tts/audio/unknown.mp3")).andExpect(jsonPath("$.code").value(12003));
        for (String input : new String[]{" ", "文".repeat(2001)}) {
            mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                    .contentType(MediaType.APPLICATION_JSON).content(payload(input, true)))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value(40000))
                    .andExpect(jsonPath("$.traceId").isNotEmpty());
        }
    }

    @Test
    void webContract() throws Exception {
        String url = "https://example.org/story";
        String body = """
                {"url":"https://example.org/story","voiceId":"male_calm","semanticEnabled":false}
                """;
        String path = "/api/tts/web-tasks";
        mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(jsonPath("$.code").value(12001));
        for (String bad : new String[]{"", "http://127.0.0.1"}) {
            mvc.perform(post(path).header("X-TTS-Code", "test-code").contentType(MediaType.APPLICATION_JSON)
                    .content(body.replace(url, bad))).andExpect(jsonPath("$.traceId").isNotEmpty())
                    .andExpect(jsonPath("$.code").value(bad.isEmpty() ? 40000 : 12008));
        }
        for (String article : new String[]{"文章".repeat(3000), "模型异常"}) {
            when(reader.read(url)).thenReturn(new com.doever.service.ArticleReader.Article("标题", article));
            byte[] result = mvc.perform(post(path).header("X-TTS-Code", "test-code")
                    .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(jsonPath("$.traceId").isNotEmpty()).andExpect(jsonPath("$.data.status").value("PENDING"))
                    .andReturn().getResponse().getContentAsByteArray();
            var task = awaitTask(mapper.readTree(result).at("/data/id").asText());
            assertEquals(url, task.path("sourceUrl").asText());
            if (article.equals("模型异常")) {
                assertEquals("FAILED", task.path("status").asText());
                assertTrue(task.path("text").asText().isEmpty());
            } else {
                assertEquals("COMPLETED", task.path("status").asText());
                assertEquals("这是一篇中文讲稿。", task.path("text").asText());
            }
            assertDeleted(task);
        }
        verifyNoInteractions(ai);
    }

    private String payload(String text, boolean semantic) throws IOException {
        return mapper.writeValueAsString(new com.doever.controller.TtsController.Input(text, "male_calm", semantic, null));
    }

    private JsonNode generate(String text, boolean semantic) throws Exception {
        requests.clear();
        String result = mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                .header("X-Trace-Id", "tts-test").contentType(MediaType.APPLICATION_JSON)
                .content(payload(text, semantic))).andExpect(jsonPath("$.traceId").value("tts-test"))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        String id = mapper.readTree(result).at("/data/id").asText();
        return awaitTask(id);
    }

    private JsonNode awaitTask(String id) throws Exception {
        for (int i = 0; i < 100; i++) {
            Thread.sleep(100);
            var response = mvc.perform(get("/api/tts/tasks/" + id).header("X-TTS-Code", "test-code"))
                    .andReturn().getResponse().getContentAsByteArray();
            JsonNode data = mapper.readTree(response).get("data");
            if (data.get("status").asText().matches("COMPLETED|FAILED")) return data;
        }
        throw new AssertionError("Task timeout");
    }

    @Test
    void upstreamFailure() throws Exception {
        var failed = generate("模拟失败", false);
        assertEquals("FAILED", failed.get("status").asText());
        assertDeleted(failed);
        verifyNoInteractions(ai);
    }

    @Test
    void synthesisAndFallback() throws Exception {
        try {
            Assumptions.assumeTrue(new ProcessBuilder("ffmpeg", "-version").start().waitFor() == 0);
        } catch (IOException ex) {
            Assumptions.abort("FFmpeg unavailable");
        }
        when(ai.chat(anyString(), anyString())).thenReturn("[\"提问\",\"答案\"]", "[\"改写内容\"]");
        var task = generate("Redis 为什么快？数据在内存中。", true);
        assertEquals("COMPLETED", task.get("status").asText());
        assertFalse(task.get("fallback").asBoolean());
        mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                .contentType(MediaType.APPLICATION_JSON).content(payload("Redis 为什么快？数据在内存中。", true)))
                .andExpect(jsonPath("$.data.id").value(task.get("id").asText()))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.audioUrl").isNotEmpty());
        assertEquals(2, requests.size());
        assertTrue(requests.get(0).startsWith("tts-test"));
        assertTrue(requests.stream().allMatch(body ->
                body.matches("(?s).*name=\"cfg_scale\".*?\\r\\n\\r\\n1\\r\\n--.*")));
        assertTrue(requests.get(0).contains("Redis 为什么快？"));
        assertTrue(requests.get(0).contains("疑问语气"));
        assertTrue(requests.get(1).contains("数据在内存中。"));
        mvc.perform(get("/api" + task.get("audioUrl").asText()).header("Range", "bytes=0-9"))
                .andExpect(status().isPartialContent()).andExpect(header().string("Content-Length", "10"))
                .andExpect(content().contentType("audio/mpeg"));
        assertEquals(2, task.get("chapters").size());
        assertTrue(task.at("/chapters/1/start").asDouble() > 0);
        String playback = "/api/tts/tasks/" + task.get("id").asText() + "/playback";
        mvc.perform(post(playback).header("X-TTS-Code", "test-code")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"position":0.2,"bookmarked":true}
                        """)).andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.traceId").isNotEmpty());
        mvc.perform(get("/api/tts/tasks").header("X-TTS-Code", "test-code"))
                .andExpect(jsonPath("$.data[0].bookmarked").value(true))
                .andExpect(jsonPath("$.data[0].position").value(0.2));
        mvc.perform(post(playback).header("X-TTS-Code", "test-code")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"position":-1,"bookmarked":false}
                        """)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value(40000));
        assertDeleted(task);
        var fallback = generate("原文", true);
        assertTrue(fallback.get("fallback").asBoolean());
        assertTrue(requests.get(0).contains("原文"));
        assertFalse(requests.get(0).contains("改写内容"));
    }

    private void assertDeleted(JsonNode task) throws Exception {
        String path = "/api/tts/tasks/" + task.get("id").asText();
        mvc.perform(delete(path)).andExpect(jsonPath("$.code").value(12001));
        mvc.perform(delete(path).header("X-TTS-Code", "test-code"))
                .andExpect(jsonPath("$.code").value(0)).andExpect(jsonPath("$.traceId").isNotEmpty());
        mvc.perform(get(path).header("X-TTS-Code", "test-code")).andExpect(jsonPath("$.code").value(12003));
        if (task.hasNonNull("audioUrl")) {
            mvc.perform(get("/api" + task.get("audioUrl").asText())).andExpect(jsonPath("$.code").value(12003));
        }
    }

    @Test
    void activeCannotBeDeleted() throws Exception {
        var gate = new java.util.concurrent.CountDownLatch(1);
        when(ai.chat(anyString(), anyString())).thenAnswer(call -> {
            gate.await(5, java.util.concurrent.TimeUnit.SECONDS);
            return "[]";
        });
        try {
            var result = mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                    .contentType(MediaType.APPLICATION_JSON).content(payload("模拟失败", true)))
                    .andReturn().getResponse().getContentAsByteArray();
            String id = mapper.readTree(result).at("/data/id").asText();
            mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                    .contentType(MediaType.APPLICATION_JSON).content(payload("模拟失败", true)))
                    .andExpect(jsonPath("$.data.id").value(id));
            mvc.perform(delete("/api/tts/tasks/" + id).header("X-TTS-Code", "test-code"))
                    .andExpect(jsonPath("$.code").value(12007)).andExpect(jsonPath("$.traceId").isNotEmpty());
        } finally {
            gate.countDown();
        }
    }
}
