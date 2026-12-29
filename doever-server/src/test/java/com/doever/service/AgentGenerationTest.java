package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AgentGenerationTest {
    private final ObjectMapper json = new ObjectMapper();

    private ObjectNode job(String model) {
        String kind = AgentGeneration.capability(model).durations().isEmpty() ? "image" : "video";
        return json.createObjectNode().put("kind", kind).put("model", model).put("prompt", "原始描述")
                .put("optimizedPrompt", "创意指令").put("negativePrompt", "重复主体");
    }

    @Test
    void modelCatalogExposesTheSameLimitsAsValidation() {
        var model = json.valueToTree(new AgentModels.Model("qwen-image-2.0-pro", "Qwen", "image", true));
        assertTrue(model.at("/capability/reference").asBoolean());
        assertEquals("1K", model.at("/capability/resolutions/0").asText());
        assertNull(AgentGeneration.capability("qwen-plus"));
    }

    @Test
    void imageSizesStayWithinTheProviderPixelBudgetAtEverySetting() {
        for (String model : List.of("qwen-image-2.0-pro", "wan2.6-t2i")) {
            var caps = AgentGeneration.capability(model);
            for (String ratio : caps.ratios()) {
                for (String resolution : caps.resolutions()) {
                    var job = job(model).put("ratio", ratio).put("resolution", resolution)
                            .put("background", "transparent");
                    AgentGeneration.validate(job);
                    var request = AgentGeneration.request(job, null, null, null);
                    var params = request.path("parameters");
                    String[] size = params.path("size").asText().split("\\*");
                    int area = Integer.parseInt(size[0]) * Integer.parseInt(size[1]);
                    if (caps.reference()) assertTrue(area >= 512 * 512 && area <= 2048 * 2048);
                    else assertTrue(area >= 1280 * 1280 && area <= 1440 * 1440);
                    assertEquals(1, params.path("n").asInt());
                    assertEquals("重复主体", params.path("negative_prompt").asText());
                    assertFalse(params.has("background"));
                    assertEquals("创意指令", request.at("/input/messages/0/content/0/text").asText());
                }
            }
        }
    }

    @Test
    void imageEditingUsesInputAspectUnlessExplicitlyOverridden() {
        var job = job("qwen-image-2.0-pro").put("reference", "ref").put("aspect", 0.5);
        AgentGeneration.validate(job);
        var request = AgentGeneration.request(job, "signed-img", null, null);
        assertEquals("signed-img", request.at("/input/messages/0/content/0/image").asText());
        assertEquals("创意指令", request.at("/input/messages/0/content/1/text").asText());
        assertEquals("720*1440", request.at("/parameters/size").asText());
        job.put("ratio", "square");
        AgentGeneration.validate(job);
        assertEquals("1:1", job.path("ratio").asText());
        assertEquals("1024*1024", AgentGeneration.request(job, "signed-img", null, null)
                .at("/parameters/size").asText());
    }

    @Test
    void automaticImageRatioHonorsHintsOnlyWhenUserHasNotChosenASetting() {
        var job = job("qwen-image-2.0-pro").put("ratio", "auto").put("prompt", "横屏照片，4：3");
        AgentGeneration.validate(job);
        assertEquals(4.0 / 3, job.path("aspect").asDouble());
        AgentGeneration.validate(job.put("prompt", "竖版海报"));
        assertEquals(9.0 / 16, job.path("aspect").asDouble());
        AgentGeneration.validate(job.put("ratio", "16:9"));
        assertEquals(16.0 / 9, job.path("aspect").asDouble());
        var video = job("wan2.7-i2v-2026-04-25").put("prompt", "换成横版").put("reference", "frame");
        AgentGeneration.validate(video);
        assertFalse(video.has("aspect"));
    }

    @Test
    void videoProtocolDependsOnModelAndDefaultsAreBackwardCompatible() {
        var job = job("wan2.6-t2v").put("ratio", "wide");
        AgentGeneration.validate(job);
        var legacy = AgentGeneration.request(job, null, null, null);
        assertEquals("1280*720", legacy.at("/parameters/size").asText());
        assertEquals(5, legacy.at("/parameters/duration").asInt());
        job.put("ratio", "3:4").put("duration", 15).put("resolution", "1K");
        AgentGeneration.validate(job);
        assertEquals("1248*1632", AgentGeneration.request(job, null, null, null).at("/parameters/size").asText());
        job.put("model", "wan2.7-t2v");
        AgentGeneration.validate(job);
        var request = AgentGeneration.request(job, null, null, null);
        assertEquals("重复主体", request.at("/input/negative_prompt").asText());
        assertEquals("创意指令", request.at("/input/prompt").asText());
        var params = request.path("parameters");
        assertFalse(params.has("size"));
        assertEquals(15, params.path("duration").asInt());
        assertEquals("3:4", params.path("ratio").asText());
        assertEquals("1080P", params.path("resolution").asText());
    }

    @Test
    void imageVideoFollowsFirstFrameWithOptionalEndFrame() {
        var job = job("wan2.7-i2v-2026-04-25").put("reference", "first").put("duration", 3);
        AgentGeneration.validate(job);
        var single = AgentGeneration.request(job, null, "signed-first", null);
        assertEquals(1, single.at("/input/media").size());
        assertEquals("720P", single.at("/parameters/resolution").asText());
        assertFalse(single.path("parameters").has("ratio"));
        job.put("lastFrame", "last");
        AgentGeneration.validate(job);
        var dual = AgentGeneration.request(job, null, "signed-first", "signed-last");
        assertEquals("first_frame", dual.at("/input/media/0/type").asText());
        assertEquals("signed-first", dual.at("/input/media/0/url").asText());
        assertEquals("last_frame", dual.at("/input/media/1/type").asText());
        assertEquals("signed-last", dual.at("/input/media/1/url").asText());
    }

    @Test
    void unsupportedCombinationsFailBeforeCharging() {
        String frames = "wan2.7-i2v-2026-04-25";
        for (var job : List.of(
                job("wan2.6-t2i").put("reference", "ref"),
                job("wan2.6-t2i").put("resolution", "2K"),
                job("qwen-image-2.0-pro").put("duration", 3),
                job("qwen-image-2.0-pro").put("background", "unsupported"),
                job("qwen-image-2.0-pro").put("reference", "ref").put("lastFrame", "tail"),
                job("wan2.7-t2v").put("ratio", "auto"),
                job("wan2.7-t2v").put("background", "opaque"),
                job("wan2.7-t2v").put("duration", 16),
                job("wan2.6-t2v").put("duration", 2),
                job("wan2.6-t2v").put("resolution", "480P"),
                job("wan2.6-t2v").put("reference", "ref"),
                job(frames), job(frames).put("lastFrame", "tail"),
                job(frames).put("reference", "ref").put("ratio", "16:9"))) {
            assertThrows(BusinessException.class, () -> AgentGeneration.validate(job));
        }
    }
}
