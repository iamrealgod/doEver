package com.doever.service;

import com.doever.TestDatabase;
import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@Import(TestDatabase.class)
@SpringBootTest(properties = "agent.admin-password=guest-test")
@ActiveProfiles("test")
@AutoConfigureMockMvc
class DailyGuestTest {
    private static final String PUBLIC = "/api/agent/guest";
    private static final String ADMIN = "/api/agent/admin";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired AgentAccess agent;
    @Autowired DailyGuest guest;
    @Autowired TtsAccess speech;
    @Autowired SpeechRepository tasks;
    String token;

    @BeforeEach
    void login() throws Exception {
        db.update("TRUNCATE agent_docs, speech, tts_access");
        token = request(post(ADMIN + "/login").content("{\"password\":\"guest-test\"}"), 0).asText();
    }

    private JsonNode request(MockHttpServletRequestBuilder builder, int code) throws Exception {
        var response = mvc.perform(builder.header("X-Trace-Id", "guest-test").contentType("application/json"))
                .andReturn().getResponse();
        var body = json.readTree(response.getContentAsByteArray());
        assertEquals(code == 40000 ? 400 : 200, response.getStatus());
        assertEquals("guest-test", response.getHeader("X-Trace-Id"));
        assertEquals("guest-test", body.path("traceId").asText());
        assertEquals(code, body.path("code").intValue());
        if (code != 0) assertTrue(body.path("data").isNull());
        return body.path("data");
    }

    private void toggle(boolean enabled) throws Exception {
        assertTrue(request(post(ADMIN + "/guest").header("X-Admin", token)
                .content("{\"enabled\":" + enabled + "}"), 0).isNull());
        assertEquals(enabled, request(get(ADMIN).header("X-Admin", token), 0).get("guestEnabled").booleanValue());
    }

    private String session(String code) throws Exception {
        return request(post(PUBLIC + "/session").content(json.createObjectNode().put("code", code).toString()), 0).asText();
    }

    @Test
    void disabledByDefaultAndRotatesOnlyWhenEnabled() throws Exception {
        request(post(ADMIN + "/guest").content("{\"enabled\":true}"), 13001);
        request(post(ADMIN + "/guest").header("X-Admin", token).content("{}"), 40000);
        request(post(PUBLIC + "/session").content("{\"code\":\"bad\"}"), 40000);
        guest.refresh();
        assertTrue(request(get(PUBLIC), 0).isNull());
        assertEquals(0, db.queryForObject("SELECT count(*) FROM agent_docs WHERE kind='guest'", Integer.class));
        toggle(true);
        var offer = request(get(PUBLIC), 0);
        assertEquals(agent.day() + "T23:59:59+08:00", offer.get("expiresAt").asText());
        String code = offer.get("code").asText();
        assertTrue(code.matches("G-[A-Z0-9]{6}"));
        String credential = session(code);
        agent.charge(credential, "local", "chat");
        toggle(false);
        assertTrue(request(get(PUBLIC), 0).isNull());
        request(get("/api/agent/state").header("X-Agent", credential), 13001);
        request(get("/api/tts/quota").header("X-TTS-Code", credential), 12001);
        toggle(true);
        assertEquals(offer, request(get(PUBLIC), 0));
        assertEquals(1, request(get("/api/agent/usage").header("X-Agent", session(code)), 0).get("chat").intValue());
        db.update("UPDATE agent_docs SET body=body || '{\"expires\":\"2000-01-01\"}'::jsonb WHERE kind='guest'");
        guest.refresh();
        assertNotEquals(code, request(get(PUBLIC), 0).get("code").asText());
        request(post(PUBLIC + "/session").content(json.createObjectNode().put("code", code).toString()), 13001);
        request(get("/api/agent/state").header("X-Agent", credential), 13001);
    }

    @Test
    void sessionsShareOnlyQuotaAndAllModelsAreAuthorized() throws Exception {
        toggle(true);
        String code = guest.offer().code();
        String first = session(code);
        String other = session(code);
        var state = request(get("/api/agent/state").header("X-Agent", first), 0);
        assertEquals(20, state.at("/user/chat").intValue());
        assertEquals(5, state.at("/user/image").intValue());
        assertEquals(0, state.at("/user/video").intValue());
        assertEquals(state.get("models").findValuesAsText("id"), json.convertValue(state.at("/user/models"), List.class));
        var entry = json.createObjectNode().put("id", "entry").put("kind", "role")
                .put("content", "{\"id\":\"entry\",\"model\":\"local\",\"name\":\"a\",\"avatar\":\"\",\"prompt\":\"b\"}");
        request(post("/api/agent/entry").header("X-Agent", first).content(entry.toString()), 0);
        assertEquals(1, request(get("/api/agent/state").header("X-Agent", first), 0).get("roles").size());
        assertTrue(request(get("/api/agent/state").header("X-Agent", other), 0).get("roles").isEmpty());
        assertEquals(ErrorCode.AGENT_LIMIT, assertThrows(BusinessException.class,
                () -> agent.charge(first, "wan2.6-t2v", "video")).error);
        try (var pool = Executors.newFixedThreadPool(6)) {
            var attempts = pool.invokeAll(IntStream.range(0, 12).<Callable<Integer>>mapToObj(i -> () -> {
                try {
                    agent.charge(i % 2 == 0 ? first : other, "wan2.6-t2i", "image");
                    return 1;
                } catch (BusinessException ex) {
                    assertEquals(ErrorCode.AGENT_LIMIT, ex.error);
                    return 0;
                }
            }).toList());
            int charged = 0;
            for (var attempt : attempts) charged += attempt.get();
            assertEquals(5, charged);
        }
        for (int i = 0; i < 20; i++) {
            agent.charge(first, "local", "chat");
            speech.requireTool(other, "ledger");
        }
        request(post("/api/ledger/parse").header("X-TTS-Code", first)
                .content("{\"text\":\"早餐 5 元\",\"today\":\"2026-12-22\"}"), 13006);
        speech.requireTool(first, "transcribe");
        request(post("/api/agent/chat").header("X-Agent", other)
                .content("{\"model\":\"local\",\"messages\":[{\"role\":\"user\",\"content\":\"test\"}]}"), 13002);
    }

    @Test
    void speechReservationsAndDebitsAreSharedButHistoryIsPrivate() throws Exception {
        toggle(true);
        String code = guest.offer().code();
        String owner = speech.require(session(code));
        String other = speech.require(session(code));
        assertEquals(new TtsAccess.Quota(5, 0, 10, 0, 1), speech.quota(owner));
        assertEquals(ErrorCode.TTS_TASK_LENGTH, assertThrows(BusinessException.class,
                () -> tasks.budget(owner, true).check(1440001)).error);
        for (int i = 0; i < 5; i++) tasks.create(owner, "id" + i, "title", "text", "voice", "key", null);
        assertEquals(ErrorCode.TTS_USES, assertThrows(BusinessException.class, () -> tasks.budget(other, true)).error);
        assertTrue(tasks.query(other, null, 0, false).isEmpty());
        assertTrue(tasks.reusable(other, "key").isEmpty());
        tasks.progress("id0", "SYNTHESIZING", 90, false, null);
        tasks.complete(owner, "id0", List.of(), 1440000, List.of());
        assertEquals(new TtsAccess.Quota(5, 1, 10, 60, 1), speech.quota(other));
        tasks.progress("id1", "SYNTHESIZING", 90, false, null);
        toggle(false);
        assertEquals(ErrorCode.TTS_ACCESS, assertThrows(BusinessException.class,
                () -> tasks.complete(owner, "id1", List.of(), 24000, List.of())).error);
    }
}
