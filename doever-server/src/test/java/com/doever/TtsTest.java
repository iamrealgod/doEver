package com.doever;

import com.doever.service.AiService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.*;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.web.client.RestClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.http.HttpStatus;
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
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest(properties = {"dashscope.api-key=stub"})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class TtsTest {
    static volatile CountDownLatch gate;
    @Autowired TestAccounts accounts;
    @Autowired com.doever.service.TtsAccess access;
    @TestConfiguration
    static class MockCloud {
        @Bean
        RestClientCustomizer fakeQwen() {
            return builder -> builder.requestInterceptor((request, body, execution) -> {
                String host = request.getURI().getHost();
                if ("127.0.0.1".equals(host)) return execution.execute(request, body);
                if ("dashscope.aliyuncs.com".equals(host)) {
                    var mapper = new ObjectMapper();
                    var input = mapper.readTree(body);
                    assertEquals("qwen3-tts-flash", input.path("model").asText());
                    assertEquals("Chinese", input.at("/input/language_type").asText());
                    assertEquals("Bearer stub", request.getHeaders().getFirst("Authorization"));
                    String text = input.at("/input/text").asText();
                    requests.add(org.slf4j.MDC.get("traceId") + ":" + input.at("/input/voice").asText() + ":" + text);
                    if (text.contains("等待")) {
                        try {
                            gate.await(5, java.util.concurrent.TimeUnit.SECONDS);
                        } catch (InterruptedException ex) {
                            Thread.currentThread().interrupt();
                            throw new IOException(ex);
                        }
                    }
                    if (text.contains("模拟失败")) return new MockClientHttpResponse(new byte[0], HttpStatus.BAD_GATEWAY);
                    int samples = text.contains("超长") ? 1440001 : text.contains("一分钟") ? 1440000 : 2400;
                    String url = "https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/" + samples;
                    var result = new MockClientHttpResponse(mapper.writeValueAsBytes(java.util.Map.of(
                            "output", java.util.Map.of("audio", java.util.Map.of("url", url)))), HttpStatus.OK);
                    result.getHeaders().setContentType(MediaType.APPLICATION_JSON);
                    return result;
                }
                assertEquals("dashscope-result-bj.oss-cn-beijing.aliyuncs.com", host);
                assertNull(request.getHeaders().getFirst("Authorization"));
                int samples = Integer.parseInt(request.getURI().getPath().substring(1));
                var wav = ByteBuffer.allocate(44 + samples * 2).order(ByteOrder.LITTLE_ENDIAN);
                wav.putInt(0, 0x46464952).putInt(8, 0x45564157).putShort(20, (short) 1).putShort(22, (short) 1)
                        .putInt(24, 24000).putShort(34, (short) 16).putInt(36, 0x61746164);
                return new MockClientHttpResponse(wav.array(), HttpStatus.OK);
            });
        }
    }
    static HttpServer server;
    static final CopyOnWriteArrayList<String> requests = new CopyOnWriteArrayList<>();
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @MockitoBean AiService ai;
    @MockitoBean com.doever.service.TranscriptionService transcription;
    @MockitoBean com.doever.service.ArticleReader reader;

    @DynamicPropertySource
    static void setup(DynamicPropertyRegistry properties) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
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
                .andExpect(jsonPath("$.data.length()").value(6))
                .andExpect(jsonPath("$.data[0].description").isNotEmpty());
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
        return awaitTask(id, "test-code");
    }

    private JsonNode awaitTask(String id, String code) throws Exception {
        for (int i = 0; i < 100; i++) {
            Thread.sleep(100);
            var response = mvc.perform(get("/api/tts/tasks/" + id).header("X-TTS-Code", code))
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
    void synthesisUsesOnlyQwenAndSupportsPlayback() throws Exception {
        try {
            Assumptions.assumeTrue(new ProcessBuilder("ffmpeg", "-version").start().waitFor() == 0);
        } catch (IOException ex) {
            Assumptions.abort("FFmpeg unavailable");
        }
        var task = generate("Redis 为什么快？数据在内存中。", true);
        assertEquals("COMPLETED", task.get("status").asText());
        assertFalse(task.get("fallback").asBoolean());
        mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", "test-code")
                .contentType(MediaType.APPLICATION_JSON).content(payload("Redis 为什么快？数据在内存中。", true)))
                .andExpect(jsonPath("$.data.id").value(task.get("id").asText()))
                .andExpect(jsonPath("$.data.status").value("COMPLETED"))
                .andExpect(jsonPath("$.data.audioUrl").isNotEmpty());
        assertEquals(2, requests.size());
        assertEquals("tts-test:Ethan:Redis 为什么快？", requests.get(0));
        assertEquals("tts-test:Ethan:数据在内存中。", requests.get(1));
        verifyNoInteractions(ai);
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
        assertFalse(task.path("semanticEnabled").asBoolean());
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
        gate = new CountDownLatch(1);
        String code = accounts.create("并发", 1, 2, 1);
        String id = submit(code, "等待", 0);
        try {
            assertEquals(id, submit(code, "等待", 0));
            submit(code, "第二篇", 12025);
            mvc.perform(delete("/api/tts/tasks/" + id).header("X-TTS-Code", code))
                    .andExpect(jsonPath("$.code").value(12007)).andExpect(jsonPath("$.traceId").isNotEmpty());
        } finally {
            gate.countDown();
        }
        assertEquals("COMPLETED", awaitTask(id, code).path("status").asText());
    }

    private String submit(String code, String text, int expected) throws Exception {
        byte[] response = mvc.perform(post("/api/tts/tasks").header("X-TTS-Code", code)
                .header("X-Trace-Id", "quota-test").contentType(MediaType.APPLICATION_JSON).content(payload(text, false)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value(expected))
                .andExpect(jsonPath("$.traceId").value("quota-test"))
                .andReturn().getResponse().getContentAsByteArray();
        return mapper.readTree(response).at("/data/id").asText();
    }

    @Test
    void actualSamplesEnforceBothMinuteLimitsAndFailuresDoNotCharge() throws Exception {
        String code = accounts.create("分钟", 5, 1, 1);
        for (String text : new String[]{"模拟失败", "超长"}) {
            var task = awaitTask(submit(code, text, 0), code);
            assertEquals("FAILED", task.path("status").asText());
            assertTrue(task.path("audioUrl").isNull());
            if (text.equals("超长")) assertTrue(task.path("error").asText().contains("单次"));
        }
        assertEquals("COMPLETED", awaitTask(submit(code, "一分钟", 0), code).path("status").asText());
        submit(code, "继续", 12026);
        mvc.perform(get("/api/tts/quota").header("X-TTS-Code", code))
                .andExpect(jsonPath("$.data.usedSeconds").value(60.0))
                .andExpect(jsonPath("$.data.usedUses").value(1));
    }

    @Test
    void changesDuringSynthesisPreventPublication() throws Exception {
        for (boolean enabled : new boolean[]{true, false}) {
            gate = new CountDownLatch(1);
            String code = accounts.create("调整额度", 2, 3, 3);
            String owner = access.require(code);
            String id = submit(code, "等待超长", 0);
            try {
                for (int i = 0; i < 100 && !requests.contains("quota-test:Ethan:等待超长"); i++) Thread.sleep(10);
                accounts.change(code, enabled, "");
                access.save(owner, 2, 1, 3);
            } finally {
                gate.countDown();
            }
            var state = service.status(owner, id);
            for (int i = 0; i < 100 && !"FAILED".equals(state.status()); i++) {
                Thread.sleep(50);
                state = service.status(owner, id);
            }
            assertEquals("FAILED", state.status());
            assertTrue(state.error().contains(enabled ? "剩余时长" : "访问码"));
            assertNull(state.audioUrl());
            accounts.change(code, true, "");
            access.save(owner, 2, 3, 3);
            assertEquals(0, access.quota(owner).usedUses());
            requests.clear();
        }
    }

    @Autowired com.doever.service.TtsService service;

    @Test
    void noLeakageBetweenCodesAndNoRefundForDeletion() throws Exception {
        String code = accounts.create("甲", 1, 2, 1);
        String other = accounts.create("乙", 1, 2, 1);
        String id = submit(code, "同稿", 0);
        assertEquals("COMPLETED", awaitTask(id, code).path("status").asText());
        assertEquals(id, submit(code, "同稿", 0));
        String path = "/api/tts/tasks/" + id;
        mvc.perform(get("/api/tts/tasks").header("X-TTS-Code", other)).andExpect(jsonPath("$.data").isEmpty());
        for (var req : java.util.List.of(get(path), delete(path), post(path + "/playback")
                .contentType(MediaType.APPLICATION_JSON).content("{\"position\":0,\"bookmarked\":true}"))) {
            mvc.perform(req.header("X-TTS-Code", other)).andExpect(jsonPath("$.code").value(12003));
        }
        String second = submit(other, "同稿", 0);
        assertNotEquals(id, second);
        assertEquals("COMPLETED", awaitTask(second, other).path("status").asText());
        mvc.perform(delete(path).header("X-TTS-Code", code)).andExpect(jsonPath("$.code").value(0));
        submit(code, "同稿", 12025);
    }
}
