package com.doever.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AgentLoopTest {
    private final ObjectMapper json = new ObjectMapper();
    private final AgentModels models = mock(AgentModels.class);
    private final AgentAccess access = mock(AgentAccess.class);
    private final ArticleReader reader = mock(ArticleReader.class);
    private final AgentSearch search = mock(AgentSearch.class);
    private final AgentLoop loop = new AgentLoop(access, models, search, reader, json);
    private final ByteArrayOutputStream out = new ByteArrayOutputStream();

    private ArrayNode request(String text) {
        var user = json.createObjectNode();
        user.putArray("models").add("qwen-plus");
        when(access.active("code")).thenReturn(user);
        when(models.models()).thenReturn(List.of(new AgentModels.Model("deepseek", "D", "chat", true),
                new AgentModels.Model("qwen-plus", "Q", "chat", true)));
        var messages = json.createArrayNode();
        messages.addObject().put("role", "user").put("content", text);
        return messages;
    }

    private JsonNode action(String tool, String input) {
        var response = json.createObjectNode();
        response.putArray("choices").addObject().putObject("message").put("content",
                json.createObjectNode().put("tool", tool).put("input", input).toString());
        return response;
    }

    @Test
    void observesSearchThenReadsAndStops() throws Exception {
        var messages = request("查询最新活动");
        String url = "https://example.org/event";
        var result = json.createObjectNode().put("text", "活动");
        result.putObject("search_info").putArray("search_results").addObject().put("url", url).put("title", "官网");
        when(search.search("活动")).thenReturn(result);
        when(reader.read(url)).thenReturn(new ArticleReader.Article("公告", "周六开幕"));
        when(models.plan(eq("qwen-plus"), anyList())).thenReturn(action("search", "活动"),
                action("read", url), action("finish", ""));
        var history = loop.run("code", "ollama", messages, out, "test");
        assertTrue(history.toString().contains("周六开幕"));
        verify(models, never()).plan(eq("deepseek"), anyList());
        for (String line : out.toString(StandardCharsets.UTF_8).lines().toList()) {
            var frame = json.readTree(line);
            assertEquals("test", frame.path("traceId").asText());
            assertEquals("step", frame.at("/data/phase").asText());
        }
    }

    @Test
    void stopsDuplicateAndBlocksSecret() throws Exception {
        var messages = request("计算");
        when(models.plan(anyString(), anyList())).thenReturn(action("calc", "0.1+0.2"));
        var answer = loop.run("code", "qwen-plus", messages, out, "test").toString();
        assertTrue(answer.contains("= 0.3"));
        assertTrue(answer.contains("重复"));
        loop.run("code", "qwen-plus", request("访问码 abc"), out, "test");
        verify(models, times(2)).plan(anyString(), anyList());
        verifyNoInteractions(search, reader);
        assertThrows(ArithmeticException.class, () -> AgentLoop.calculate("2/0"));
    }
}
