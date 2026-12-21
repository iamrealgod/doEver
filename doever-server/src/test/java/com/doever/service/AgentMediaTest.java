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
