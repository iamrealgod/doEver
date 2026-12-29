package com.doever.service;

import com.aliyun.oss.OSS;
import com.aliyun.oss.model.ObjectMetadata;
import com.doever.TestDatabase;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.util.UUID;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.http.MediaType.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@SpringBootTest
@DirtiesContext
@ActiveProfiles("test")
@Import(TestDatabase.class)
class AgentMediaTest {
    @Autowired
    DataSource dataSource;

    @Test
    void retryIsIsolatedAndKeepsOriginalDesignAndPrivateInputUntilExpiry() throws Exception {
        var json = new ObjectMapper();
        var db = new AgentStore(dataSource, json);
        var models = new AgentModels(new MockEnvironment().withProperty("dashscope.api-key", "demo"),
                RestClient.create(), db);
        var access = new AgentAccess(db, new DailyGuest(db, models), "");
        var oss = mock(OSS.class);
        var media = new AgentMedia(access, db, models, "test", oss);
        var account = json.createObjectNode().put("id", "editor").put("enabled", true).put("image", 2);
        String model = "qwen-image-2.0-pro";
        account.putArray("models").add(model);
        db.put("", "account", AgentAccess.digest("editor-code"), account);
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(480, 360, 1), "png", bytes);
        String id = UUID.randomUUID().toString();
        var job = json.createObjectNode().put("id", id).put("kind", "image")
                .put("prompt", "给桌上增加茶杯").put("ratio", "auto").put("model", model);
        var invalid = new org.springframework.mock.web.MockMultipartFile("reference", new byte[]{0});
        assertThrows(com.doever.exception.BusinessException.class,
                () -> media.submit("editor-code", "editor", job.deepCopy(), invalid, null));
        var file = new org.springframework.mock.web.MockMultipartFile("reference", bytes.toByteArray());
        media.submit("editor-code", "editor", job, file, null);
        var saved = db.get("editor", "work", id);
        assertEquals(4.0 / 3, saved.path("aspect").asDouble(), 0.001);
        assertFalse(saved.at("/design/optimizedPrompt").asText().isBlank());
        assertFalse(media.works("editor").getFirst().has("design"));
        db.put("editor", "work", id, saved.put("status", "failed").put("finished", java.time.Instant.now().toString()));
        String copy = UUID.randomUUID().toString();
        var retry = json.createObjectNode().put("id", copy).put("retryOf", id);
        assertThrows(com.doever.exception.BusinessException.class, () -> media.retry("editor-code", "other", retry));
        media.retry("editor-code", "editor", retry);
        media.retry("editor-code", "editor", retry);
        assertEquals(2, access.usage("editor").path("image").asInt());
        var next = db.get("editor", "work", copy);
        assertEquals(saved.get("design"), next.get("design"));
        String key = "agent/editor/" + id + "/reference";
        verify(oss).copyObject("test", key, "test", "agent/editor/" + copy + "/reference");
        db.put("editor", "work", id, saved.put("finished", "2020-01-01T00:00:00Z"));
        db.put("editor", "work", copy, next.put("status", "failed").put("finished", java.time.Instant.now().toString()));
        media.process();
        assertTrue(db.get("editor", "work", id).path("materialsExpired").asBoolean());
        assertEquals(copy, db.get("editor", "work", copy).path("reference").asText());
    }

    @Test
    void pollsWithoutResubmittingAndArchivesPrivateFiles() throws Exception {
        var json = new ObjectMapper();
        var db = new AgentStore(dataSource, json);
        var models = new AgentModels(new MockEnvironment().withProperty("dashscope.api-key", "demo"),
                RestClient.create(), db);
        var access = new AgentAccess(db, new DailyGuest(db, models), "");
        var oss = mock(OSS.class);
        var media = new AgentMedia(access, db, models, "test", oss);
        var account = json.createObjectNode().put("id", "owner").put("enabled", true).put("video", 1).put("image", 1);
        account.putArray("models").add("wan2.6-t2v").add("wan2.6-t2i");
        db.put("", "account", AgentAccess.digest("test"), account);
        var builder = models.http.mutate();
        var server = MockRestServiceServer.bindTo(builder).build();
        var client = builder.build();
        org.springframework.test.util.ReflectionTestUtils.setField(models, "http", client);
        String root = models.dash + "/api/v1/";
        server.expect(requestTo(root + "services/aigc/video-generation/video-synthesis"))
                .andExpect(header("X-DashScope-Async", "enable"))
                .andRespond(withSuccess("{\"output\":{\"task_id\":\"task\"}}", APPLICATION_JSON));
        server.expect(requestTo(root + "tasks/task")).andRespond(withSuccess("""
                {"output":{"task_status":"SUCCEEDED","video_url":"https://test.aliyuncs.com/clip"}}
                """, APPLICATION_JSON));
        server.expect(requestTo("https://test.aliyuncs.com/clip")).andRespond(withSuccess("video", APPLICATION_OCTET_STREAM));
        server.expect(requestTo(root + "services/aigc/multimodal-generation/generation")).andRespond(withSuccess("""
                {"output":{"choices":[{"message":{"content":[{"image":"https://test.aliyuncs.com/pic"}]}}]}}
                """, APPLICATION_JSON));
        server.expect(requestTo("https://test.aliyuncs.com/pic")).andRespond(withSuccess("image", APPLICATION_OCTET_STREAM));
        for (String kind : new String[]{"video", "image"}) {
            var job = json.createObjectNode().put("id", UUID.randomUUID().toString()).put("kind", kind)
                    .put("prompt", "test").put("ratio", "wide").put("model", kind.equals("video") ? "wan2.6-t2v" : "wan2.6-t2i");
            media.submit("test", "owner", job);
            media.submit("test", "owner", job);
            assertEquals(1, access.usage("owner").path(kind).asInt());
            media.process();
            media.process();
        }
        server.verify();
        assertEquals(2, media.works("owner").size());
        assertTrue(media.works("owner").stream().allMatch(j -> "ready".equals(j.path("status").asText())));
        assertTrue(media.works("other").isEmpty());
        verify(oss, times(2)).putObject(eq("test"), startsWith("agent/owner/"), any(File.class), any(ObjectMetadata.class));
    }
}
