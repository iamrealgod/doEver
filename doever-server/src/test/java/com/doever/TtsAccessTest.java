package com.doever;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.AgentAccess;
import com.doever.service.TtsAccess;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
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
@SpringBootTest(properties = {"agent.admin-password=test-admin", "tts.access-code=test-legacy"})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class TtsAccessTest {
    private static final String PATH = "/api/agent/admin/tts";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired TtsAccess access;
    String admin;

    @BeforeEach
    void login() throws Exception {
        admin = request(post("/api/agent/admin/login").content("{\"password\":\"test-admin\"}"), 0).asText();
    }

    private JsonNode request(MockHttpServletRequestBuilder builder, int code) throws Exception {
        var response = mvc.perform(builder.contentType("application/json").header("X-Trace-Id", "speech-admin"))
                .andReturn().getResponse();
        JsonNode body = json.readTree(response.getContentAsByteArray());
        assertEquals("speech-admin", body.path("traceId").asText());
        assertEquals("speech-admin", response.getHeader("X-Trace-Id"));
        assertEquals(code, body.path("code").asInt());
        if (code != 0) assertTrue(body.path("data").isNull());
        return body.path("data");
    }

    private ObjectNode form(String id) {
        return json.createObjectNode().put("id", id).put("name", "配音室").put("enabled", true)
                .put("maxUses", 5).put("maxMinutes", 8).put("maxMinutesPerTask", 3);
    }

    private JsonNode save(ObjectNode data, int code) throws Exception {
        return request(post(PATH).header("X-Admin", admin).content(data.toString()), code);
    }

    @Test
    void issuesOnceAndPreservesUsageOnEditAndReactivation() throws Exception {
        String code = save(form(""), 0).asText();
        String owner = access.require(code);
        assertNotEquals(owner, code);
        assertEquals(AgentAccess.digest(code), db.queryForObject("SELECT code_hash FROM tts_access WHERE id=?",
                String.class, owner));
        var items = request(get(PATH).header("X-Admin", admin), 0);
        assertFalse(items.toString().contains(code));
        assertFalse(items.toString().contains(AgentAccess.digest(code)));
        assertEquals(owner, items.at("/0/id").asText());
        assertEquals(3, items.at("/0/quota/maxMinutesPerTask").intValue());
        request(get("/api/agent/state").header("X-Agent", code), 13001);
        request(get(PATH).header("X-Admin", code), 13001);
        db.update("UPDATE tts_access SET used_samples=36000, used_uses=1 WHERE id=?", owner);
        assertTrue(save(form(owner).put("enabled", false), 0).isNull());
        assertEquals(ErrorCode.TTS_ACCESS, assertThrows(BusinessException.class, () -> access.require(code)).error);
        assertTrue(save(form(owner).put("maxMinutes", 15), 0).isNull());
        assertEquals(new TtsAccess.Quota(5, 1, 15, 1.5, 3), access.quota(access.require(code)));
    }

    @Test
    void rotatesConfiguredCodeWithoutRestoringLimitsOrReactivatingIt() throws Exception {
        assertEquals("legacy", access.require("test-legacy"));
        assertEquals(new TtsAccess.Quota(20, 0, 60, 0, 10), access.quota("legacy"));
        save(form("legacy").put("enabled", false), 0);
        var rotated = new TtsAccess(db, "rotated-code");
        assertThrows(BusinessException.class, () -> rotated.require("rotated-code"));
        save(form("legacy"), 0);
        assertThrows(BusinessException.class, () -> rotated.require("test-legacy"));
        assertEquals(new TtsAccess.Quota(5, 0, 8, 0, 3), rotated.quota(rotated.require("rotated-code")));
        var disabled = new TtsAccess(db, "");
        assertThrows(BusinessException.class, () -> disabled.require(""));
        assertThrows(BusinessException.class, () -> disabled.require("rotated-code"));
        assertTrue(disabled.accounts().stream().noneMatch(a -> a.id().equals("legacy")));
        assertEquals("legacy", new TtsAccess(db, "test-legacy").require("test-legacy"));
    }

    @Test
    void requiresAdminAndPositiveWholeLimits() throws Exception {
        request(get(PATH), 13001);
        request(post(PATH).header("X-Admin", "test-legacy").content(form("").toString()), 13001);
        save(form("").put("maxUses", 0), 40000);
        save(form("").put("maxMinutes", -1), 40000);
        save(form("").put("maxMinutesPerTask", 1.5), 40000);
        save(form("").put("name", " "), 40000);
        save(form("00000000-0000-0000-0000-000000000000"), 40000);
        request(post("/api/agent/admin/logout").header("X-Admin", admin), 0);
        request(get(PATH).header("X-Admin", admin), 13001);
    }
}
