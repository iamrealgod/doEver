package com.doever;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.AgentAccess;
import com.doever.service.TtsAccess;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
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

@Import({TestDatabase.class, TestAccounts.class})
@SpringBootTest(properties = {"agent.admin-password=test-admin", "tts.access-code=test-legacy"})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class TtsAccessTest {
    private static final String PATH = "/api/agent/admin/tts";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired TtsAccess access;
    @Autowired TestAccounts accounts;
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
        return json.createObjectNode().put("id", id)
                .put("maxUses", 5).put("maxMinutes", 8).put("maxMinutesPerTask", 3);
    }

    private JsonNode save(ObjectNode data, int code) throws Exception {
        return request(post(PATH).header("X-Admin", admin).content(data.toString()), code);
    }

    @Test
    void singlePersonalCodeAndIndependentQuota() throws Exception {
        String code = request(post("/api/agent/admin/account").header("X-Admin", admin).content("""
                {"id":"","name":"配音室","enabled":true,"models":[]}
                """), 0).asText();
        String id = access.require(code);
        assertNull(db.queryForObject("SELECT code_hash FROM tts_access WHERE id=?", String.class, id));
        assertEquals(new TtsAccess.Quota(20, 0, 60, 0, 10), access.quota(id));
        assertTrue(save(form(id), 0).isNull());
        var items = request(get(PATH).header("X-Admin", admin), 0);
        assertFalse(items.toString().contains(code));
        assertFalse(items.toString().contains(AgentAccess.digest(code)));
        assertEquals(id, items.at("/accounts/0/id").asText());
        assertEquals(3, items.at("/accounts/0/quota/maxMinutesPerTask").intValue());
        assertFalse(items.at("/accounts/0/canLink").asBoolean());
        request(get("/api/agent/state").header("X-Agent", code), 0);
        request(get(PATH).header("X-Admin", code), 13001);
        db.update("UPDATE tts_access SET used_samples=36000,used_uses=1 WHERE id=?", id);
        for (boolean enabled : new boolean[]{false, true}) {
            accounts.change(code, enabled, enabled ? "2000-01-01" : "");
            assertEquals(ErrorCode.TTS_ACCESS, assertThrows(BusinessException.class, () -> access.require(code)).error);
            request(get("/api/tts/quota").header("X-TTS-Code", code), 12001);
            request(post("/api/tts/transcribe").header("X-TTS-Code", code).content("{\"audio\":\"AAAA\"}"), 12001);
            request(post("/api/ledger/parse").header("X-TTS-Code", code)
                    .content("{\"today\":\"2026-05-01\",\"text\":\"咖啡十元\"}"), 12001);
        }
        accounts.change(code, true, "");
        assertTrue(save(form(id).put("maxMinutes", 15), 0).isNull());
        assertEquals(new TtsAccess.Quota(5, 1, 15, 1.5, 3), access.quota(access.require(code)));
    }

    private void link(String id, String old, int code) throws Exception {
        request(post(PATH + "/link").header("X-Admin", admin)
                .content(json.createObjectNode().put("id", id).put("legacyId", old).toString()), code);
    }

    @Test
    void onlyAdminCanLinkOnceAndOnlyToAnEmptyAccount() throws Exception {
        String old = UUID.randomUUID().toString();
        db.update("""
                INSERT INTO tts_access(id,code_hash,name,enabled,max_uses,used_uses,used_samples)
                VALUES ('legacy',null,'原配置码',false,9,2,36000),(?,?,'旧账号',false,5,0,0)
                """, old, AgentAccess.digest("old-speech"));
        for (String code : List.of("test-legacy", "old-speech"))
            request(get("/api/tts/quota").header("X-TTS-Code", code), 12001);
        String source = """
                INSERT INTO speech(id,owner,title,source,voice,semantic,status,created)
                VALUES(?,?,'标题','原文','voice',false,'FAILED',0)
                """;
        db.update(source, "old-task", "legacy");
        String primary = accounts.create("甲", 20, 60, 10);
        String other = accounts.create("乙", 20, 60, 10);
        String id = access.require(primary);
        String otherId = access.require(other);
        assertTrue(access.accounts().accounts().stream().anyMatch(a -> a.id().equals(id) && a.canLink()));
        request(post(PATH + "/link").content("{\"id\":\"" + id + "\",\"legacyId\":\"legacy\"}"), 13001);
        link(id, otherId, 12029);
        link(id, "legacy", 0);
        assertEquals(new TtsAccess.Quota(9, 2, 60, 1.5, 10), access.quota(id));
        assertEquals("old-task", request(get("/api/tts/tasks").header("X-TTS-Code", primary), 0).at("/0/id").asText());
        request(get("/api/tts/tasks/old-task").header("X-TTS-Code", other), 12003);
        link(otherId, "legacy", 12029);
        link(id, old, 12029);
        db.update(source, "owned-task", otherId);
        link(otherId, old, 12029);
        String custom = access.require(accounts.create("丙", 30, 60, 10));
        link(custom, old, 12029);
        assertTrue(access.accounts().legacy().stream().noneMatch(a -> "legacy".equals(a.id())));
    }

    @Test
    void concurrentLinksTransferQuotaExactlyOnce() throws Exception {
        String old = UUID.randomUUID().toString();
        db.update("INSERT INTO tts_access(id,name,enabled,used_uses) VALUES(?,'旧账号',false,4)", old);
        var targets = List.of(access.require(accounts.create("一", 20, 60, 10)),
                access.require(accounts.create("二", 20, 60, 10)));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var attempts = pool.invokeAll(targets.stream().<Callable<Boolean>>map(id -> () -> {
                try {
                    access.link(id, old);
                    return true;
                } catch (BusinessException ex) {
                    assertEquals(ErrorCode.TTS_LINK, ex.error);
                    return false;
                }
            }).toList());
            assertNotEquals(attempts.getFirst().get(), attempts.getLast().get());
        }
        assertEquals(4, targets.stream().map(access::quota).mapToInt(TtsAccess.Quota::usedUses).sum());
    }

    @Test
    void requiresAdminAndPositiveWholeLimits() throws Exception {
        request(get(PATH), 13001);
        request(post(PATH).header("X-Admin", "test-legacy").content(form(TestAccounts.OWNER).toString()), 13001);
        save(form(TestAccounts.OWNER).put("maxUses", 0), 40000);
        save(form(TestAccounts.OWNER).put("maxMinutes", -1), 40000);
        save(form(TestAccounts.OWNER).put("maxMinutesPerTask", 1.5), 40000);
        save(form(""), 40000);
        save(form("00000000-0000-0000-0000-000000000000"), 40000);
        request(post("/api/agent/admin/logout").header("X-Admin", admin), 0);
        request(get(PATH).header("X-Admin", admin), 13001);
    }
}
