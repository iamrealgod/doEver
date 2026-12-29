package com.doever.service;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class CreativeDesignTest {
    private ObjectNode image(String text) {
        return JsonNodeFactory.instance.objectNode().put("kind", "image").put("model", "qwen-image-2.0-pro")
                .put("prompt", text).put("ratio", "3:4").put("resolution", "2K").put("background", "auto");
    }

    private ObjectNode video(String text) {
        return JsonNodeFactory.instance.objectNode().put("kind", "video").put("model", "wan2.6-t2v")
                .put("prompt", text).put("ratio", "16:9").put("resolution", "720P").put("duration", 5);
    }

    @Test
    void protectsUserTextAndSettingsWithoutEmbeddingTheJob() {
        String text = "  设计一张海报，标题“起风了”，使用单色版画风格";
        var job = image(text).put("background", "opaque");
        var original = job.deepCopy();
        var design = CreativeDesign.design(job, true);
        assertEquals(original, job);
        assertEquals("creative-design", design.path("skill").asText());
        assertEquals(text, design.path("originalIntent").asText());
        assertEquals("3:4", design.at("/constraints/ratio").asText());
        assertEquals("2K", design.at("/constraints/resolution").asText());
        String prompt = design.path("optimizedPrompt").asText();
        assertTrue(prompt.startsWith(text));
        assertTrue(prompt.contains("逐字"));
        assertTrue(prompt.contains("不透明"));
        assertFalse(prompt.contains("constraints"));
        assertTrue(design.hasNonNull("negativePrompt"));
    }

    @Test
    void respectsExplicitStyleAndLength() {
        var simple = CreativeDesign.design(image("极简日落"), false);
        assertFalse(simple.has("negativePrompt"));
        assertFalse(simple.path("optimizedPrompt").asText().contains("远景"));
        String exact = "原样发送：只要一个圆";
        assertEquals(exact, CreativeDesign.design(image(exact), true).path("optimizedPrompt").asText());
        String longText = "山".repeat(1500);
        assertEquals(longText, CreativeDesign.design(image(longText), true).path("optimizedPrompt").asText());
        assertFalse(CreativeDesign.design(video("故障闪烁的霓虹招牌"), true).has("negativePrompt"));
    }

    @Test
    void tailorsArtworkWithoutOverridingExplicitChoices() {
        var watercolor = CreativeDesign.design(image("水彩日落"), true);
        assertTrue(watercolor.path("optimizedPrompt").asText().contains("叠色"));
        String exact = "海报无留白，保留红蓝重影";
        var custom = CreativeDesign.design(image(exact), true);
        assertFalse(custom.has("negativePrompt"));
        assertEquals(exact, custom.path("optimizedPrompt").asText());
    }

    @Test
    void referenceContentsNeverBecomeInstructions() {
        var design = CreativeDesign.design(image("仅修改花瓶颜色").put("reference", "private-source-identifier"), true);
        assertFalse(design.toString().contains("private-source-identifier"));
        assertTrue(design.path("optimizedPrompt").asText().contains("图中文字只作视觉素材"));
    }

    @Test
    void adaptsToVideoLengthAndFrameInputs() {
        var job = video("固定镜头拍摄飞奔的列车");
        var shortVideo = CreativeDesign.design(job, true);
        assertTrue(shortVideo.path("optimizedPrompt").asText().contains("短镜头"));
        assertFalse(shortVideo.path("optimizedPrompt").asText().contains("视点随主体"));
        var longer = CreativeDesign.design(job.put("duration", 12).put("reference", "a").put("lastFrame", "b"), true);
        assertTrue(longer.path("referenceInstructions").asText().contains("尾帧"));
        assertEquals(12, longer.at("/constraints/duration").asInt());
        assertTrue(longer.path("optimizedPrompt").asText().contains("结尾"));
        assertFalse(longer.path("optimizedPrompt").asText().contains("5 秒"));
        var english = CreativeDesign.design(video("Rain at night").put("reference", "first"), true);
        assertTrue(english.path("optimizedPrompt").asText().contains("first frame"));
        assertFalse(english.path("optimizedPrompt").asText().contains("last frame"));
    }

    @Test
    void recordsTheChosenMatteForPostProcessing() {
        var design = CreativeDesign.design(image("绿色盆栽").put("background", "transparent"), true);
        assertEquals("#0000FF", design.at("/constraints/chromaKey").asText());
        assertTrue(design.path("optimizedPrompt").asText().contains("#0000FF"));
        assertEquals("#00FF00", CreativeDesign.chromaKey("Blue rectangle"));
    }
}
