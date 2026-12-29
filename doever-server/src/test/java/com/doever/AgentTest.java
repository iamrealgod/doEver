package com.doever;

import com.doever.service.AgentStore;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@Import(TestDatabase.class)
@SpringBootTest(properties = {"agent.admin-password=test-admin", "agent.bucket=", "dashscope.api-key=",
        "agent.custom-hosts=example.org", "agent.encryption-key=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class AgentTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired AgentStore db;
    String admin;
    String code;

    JsonNode request(MockHttpServletRequestBuilder builder, int expected) throws Exception {
        var response = mvc.perform(builder.contentType("application/json").header("X-Trace-Id", "agent-test"))
                .andReturn().getResponse();
        var body = json.readTree(response.getContentAsByteArray());
        assertEquals("agent-test", body.path("traceId").asText());
        assertEquals(expected, body.path("code").asInt());
        if (expected != 0) assertTrue(body.path("data").isNull());
        return body.path("data");
    }

    ObjectNode account(String id, String name) {
        var item = json.createObjectNode().put("id", id).put("name", name).put("enabled", true)
                .put("chat", 1).put("image", 1).put("video", 0);
        item.putArray("models").add("local");
        return item;
    }

    String save(ObjectNode form) throws Exception {
        return request(post("/api/agent/admin/account").header("X-Admin", admin)
                .content(form.toString()), 0).asText();
    }

    @BeforeEach
    void setup() throws Exception {
        admin = request(post("/api/agent/admin/login").content("{\"password\":\"test-admin\"}"), 0).asText();
        code = save(account("", "demo"));
    }

    @Test
    void ownerQuotaIsExclusive() throws Exception {
        String owner = save(account("", "owner").put("chat", 0).put("unlimited", true));
        String body = "{\"model\":\"local\",\"messages\":[{\"role\":\"user\",\"content\":\"local\"}]}";
        request(post("/api/agent/chat").header("X-Agent", owner).content(body), 0);
        request(post("/api/agent/admin/account").header("X-Admin", admin)
                .content(account("", "second").put("unlimited", true).toString()), 40000);
        request(post("/api/agent/chat/stream").header("X-Agent", owner).content(body), 40000);
    }

    @Test
    void accessAndIsolation() throws Exception {
        request(get("/api/agent/admin").header("X-Admin", code), 13001);
        request(get("/api/agent/state").header("X-Agent", "invalid"), 13001);
        String other = save(account("", "other"));
        String entry = json.createObjectNode().put("kind", "role").put("id", "one").put("content",
                json.createObjectNode().put("id", "one").put("name", "test").put("model", "local")
                        .put("avatar", "X").put("prompt", "test").toString()).toString();
        request(post("/api/agent/entry").header("X-Agent", code).content(entry), 0);
        var own = request(get("/api/agent/state").header("X-Agent", code), 0);
        assertEquals(1, own.path("roles").size());
        assertFalse(own.path("user").has("hash"));
        var second = request(get("/api/agent/state").header("X-Agent", other), 0);
        assertTrue(second.path("roles").isEmpty());
        var form = account(own.at("/user/id").asText(), "demo").put("expires", "2020-01-01");
        save(form);
        assertTrue(request(get("/api/agent/state").header("X-Agent", code), 0).at("/user/expired").asBoolean());
        request(post("/api/agent/entry").header("X-Agent", code).content(entry), 13002);
        save(form.put("enabled", false));
        request(get("/api/agent/state").header("X-Agent", code), 13001);
    }

    @Test
    void rejectsUnsyncedLocalDataAndRevokesSession() throws Exception {
        var data = json.createObjectNode().put("kind", "thread").put("id", "one");
        ObjectNode thread = json.createObjectNode().put("id", "one").put("title", "test")
                .put("model", "local").put("role", "0").put("local", true).put("sync", false);
        thread.putArray("messages");
        data.put("content", thread.toString());
        request(post("/api/agent/entry").header("X-Agent", code).content(data.toString()), 40000);
        request(post("/api/agent/admin/logout").header("X-Admin", admin), 0);
        request(get("/api/agent/admin").header("X-Admin", admin), 13001);
    }

    @Test
    void quotaAndValidation() throws Exception {
        request(post("/api/agent/chat").header("X-Agent", code).content("{}"), 40000);
        String chat = "{\"model\":\"local\",\"messages\":[{\"role\":\"user\",\"content\":\"local\"}]}";
        request(post("/api/agent/chat").header("X-Agent", code).content(chat), 0);
        request(post("/api/agent/chat").header("X-Agent", code).content(chat), 13002);
        request(post("/api/agent/admin/retention").header("X-Admin", admin)
                .content("{\"image\":0,\"video\":30}"), 40000);
        request(post("/api/agent/generate").header("X-Agent", code).content("{}"), 40000);
    }

    @Test
    void generationContracts() throws Exception {
        assertTrue(request(get("/api/agent/generation/capabilities"), 0)
                .at("/qwen-image-2.0-pro/reference").asBoolean());
        var own = request(get("/api/agent/state").header("X-Agent", code), 0);
        assertTrue(own.path("models").findValuesAsText("lastFrame").contains("true"));
        var job = json.createObjectNode().put("id", UUID.randomUUID().toString()).put("thread", "thread")
                .put("prompt", "画一朵花").put("model", "qwen-image-2.0-pro").put("kind", "image").put("ratio", "auto");
        var response = mvc.perform(multipart("/api/agent/generate")
                .file(new org.springframework.mock.web.MockMultipartFile("job", "job", "application/json", json.writeValueAsBytes(job)))
                .file("reference", new byte[]{1}).header("X-Agent", code).header("X-Trace-Id", "multipart"))
                .andReturn().getResponse();
        var body = json.readTree(response.getContentAsByteArray());
        assertEquals("multipart", body.path("traceId").asText());
        assertEquals(13004, body.path("code").asInt());
        request(post("/api/agent/generate").header("X-Agent", code).content(job.put("duration", 16).toString()), 40000);
        request(post("/api/agent/generate/retry").header("X-Agent", code).content("{}"), 40000);
    }

    @Test
    void customKeyIsNotExposed() throws Exception {
        var config = json.createObjectNode().put("id", "").put("name", "private").put("model", "test")
                .put("url", "https://example.org/v1").put("secret", "test-token").put("enabled", true);
        request(post("/api/agent/admin/model").header("X-Admin", admin).content(config.toString()), 0);
        assertFalse(db.list("", "model").toString().contains("test-token"));
        var data = request(get("/api/agent/admin").header("X-Admin", admin), 0);
        assertFalse(data.at("/custom/0").has("secret"));
        request(post("/api/agent/admin/model").header("X-Admin", admin)
                .content(config.put("url", "https://other.example.org/v1").toString()), 40000);
    }

    @Test
    void expiredWorksRemainInHistoryWithoutDownload() throws Exception {
        var own = request(get("/api/agent/state").header("X-Agent", code), 0);
        String owner = own.at("/user/id").asText();
        String id = UUID.randomUUID().toString();
        db.put(owner, "work", id, json.createObjectNode().put("kind", "image").put("status", "ready")
                .put("finished", "2020-01-01T00:00:00Z").put("prompt", "landscape").put("owner", owner));
        var items = request(get("/api/agent/works").header("X-Agent", code), 0);
        assertEquals("expired", items.at("/0/status").asText());
        assertEquals("landscape", items.at("/0/prompt").asText());
        request(get("/api/agent/works/" + id).header("X-Agent", code), 13003);
    }
}
