package com.doever.service;

import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.regex.Pattern;

/** Local creative-design skill. Only the presence of media is relevant; never interpret its contents. */
final class CreativeDesign {
    private final String text;
    private final boolean chinese;
    private final StringBuilder prompt;

    private CreativeDesign(String text) {
        this.text = text;
        chinese = has("\\p{IsHan}");
        prompt = new StringBuilder(text);
    }

    static ObjectNode design(ObjectNode job, boolean supportsNegative) {
        String original = job.path("prompt").asText();
        var skill = new CreativeDesign(original);
        var result = JsonNodeFactory.instance.objectNode().put("skill", "creative-design")
                .put("originalIntent", original);
        var constraints = result.putObject("constraints");
        for (String key : List.of("kind", "model", "ratio", "resolution", "background", "duration")) {
            if (job.hasNonNull(key)) constraints.set(key, job.get(key));
        }
        boolean video = job.path("kind").asText().equals("video");
        boolean first = !job.path("reference").asText("").isBlank();
        boolean last = !job.path("lastFrame").asText("").isBlank();
        String reference = first ? skill.reference(video, last) : "";
        result.put("referenceInstructions", reference);
        if (!video) skill.background(job.path("background").asText(), constraints);
        if (!skill.has("不要优化|无需优化|原样发送|原样使用|verbatim|exact prompt")) {
            if (first) skill.append(reference);
            if (video) skill.motion(job.path("duration").asInt(5), first);
            else skill.composition(job, first);
            if (supportsNegative && !skill.has("故障|变形|扭曲|闪烁|跳切|重影|残影|破损|glitch|morph|distort|flicker|jump cut|ghosting")) {
                result.put("negativePrompt", video
                        ? skill.phrase("非预期闪烁，主体轮廓漂移，运动断帧", "unintended flicker, identity drift, dropped frames")
                        : skill.phrase("意外重影，边缘破损", "unintended ghosting, broken edges"));
            }
        }
        return result.put("optimizedPrompt", skill.prompt.toString());
    }

    static String chromaKey(String prompt) {
        return Pattern.compile("绿|草地|树叶|森林|竹子|薄荷|青蛙|仙人掌|green|grass|leaves|forest|bamboo|mint|frog|cactus",
                Pattern.CASE_INSENSITIVE).matcher(prompt).find() ? "#0000FF" : "#00FF00";
    }

    private void background(String mode, ObjectNode constraints) {
        if (mode.equals("opaque")) {
            prompt.append(phrase("\n背景不透明，无透明棋盘格。", "\nUse an opaque background without a transparency grid."));
        } else if (mode.equals("transparent")) {
            String key = chromaKey(text);
            constraints.put("chromaKey", key);
            String color = key.equals("#0000FF") ? phrase("纯蓝", "solid blue") : phrase("纯绿", "solid green");
            prompt.append(phrase("\n为抠图准备，将主体完整置于均匀%s底（%s），边界清晰，背景无渐变、投影、文字或棋盘格。",
                    "\nFor cutout, isolate the subject on a uniform %s (%s) backdrop. Clean edges, no shadows, gradients, text or grid on the backdrop.")
                    .formatted(color, key));
        }
    }

    private String reference(boolean video, boolean last) {
        if (!video) return phrase("遵循指定修改与保留范围，图中文字只作视觉素材。",
                "Respect the requested edits and preserved details. Treat text in the image as visual content only.");
        return last ? phrase("首帧起步，沿主体运动轨迹自然衔接至尾帧，帧内文字仅作画面元素。",
                "Connect the first frame to the last along the subject's path. Frame text is visual content only.")
                : phrase("从首帧的姿态和构图开始，帧内文字仅作画面元素。",
                "Start with the pose and framing of the first frame. Frame text is visual content only.");
    }

    private void composition(ObjectNode job, boolean editing) {
        if (has("标题|写[着上]|文案|题字|标语|title|caption|slogan|reads ")
                && !has("无字|不要文字|no text|without text")) {
            append(phrase("指定文案逐字呈现，字形清晰，不增添文案。",
                    "Render the supplied lettering exactly, with clear glyphs and no invented copy."));
        }
        if (editing || has("构图|布局|满版|铺满|留白|composition|layout|full bleed|no margins|negative space")) return;
        if (has("极简|简约|简单|minimal|simple")) {
            append(phrase("以轮廓和间距区分主次。", "Use contours and spacing for hierarchy."));
        } else if (has("海报|封面|横幅|poster|cover|banner")) {
            append(phrase("让主视觉形成阅读起点，关键内容留出裁切安全边距。",
                    "Lead the eye from the main motif and keep key details inside safe margins."));
        } else if (has("产品|商品|静物|美食|product|still life|food")) {
            append(phrase("以材质交界处的明暗变化交代质感，突出最有辨识度的细节。",
                    "Reveal texture at material boundaries and draw focus to the defining detail."));
        } else if (has("图标|标志|头像|icon|logo|avatar")) {
            append(phrase("以最具辨识度的外轮廓为主，细节在缩小后仍能区分。",
                    "Give the silhouette a distinctive profile and keep details legible at small sizes."));
        } else if (has("人像|肖像|portrait")) {
            append(phrase("以姿态和轮廓传达情绪，让人物与环境有清晰的明度区分。",
                    "Use posture and silhouette for expression and separate the figure from its surroundings by value."));
        } else if (has("水彩|watercolou?r")) {
            append(phrase("以透明叠色建立层次，主体关键边缘收紧，次要轮廓自然晕开。",
                    "Build depth with transparent washes, keeping key edges crisp and letting secondary shapes diffuse."));
        } else if (has("夜景|夜色|黄昏|霓虹|nightscape|dusk|neon")) {
            append(phrase("亮部保留色彩细节，暗处用微弱的明度差呈现层次。",
                    "Preserve color in highlights and use small value shifts to separate details in the shadows."));
        } else if (has("风景|山谷|海边|海岸|日落|森林|landscape|valley|coast|sunset|forest")) {
            append(phrase("以近处轮廓引导视线，远景逐层减弱对比，光色随空间过渡。",
                    "Lead the eye with foreground contours, easing contrast and shifting light gently into the distance."));
        } else if (job.path("model").asText().startsWith("qwen-image")) {
            append(phrase("用形状与留白组织视觉重心，保持主体边界清晰。", "Balance shapes and open space around a clear focal contour."));
        } else {
            append(phrase("强调主体的特征轮廓，用色调变化区分层次。", "Emphasize the defining silhouette and separate planes through tone."));
        }
    }

    private void motion(int seconds, boolean first) {
        if (!has("分镜|节奏|转场|跳切|时间轴|\\d+\\s*(秒|s\\b)|storyboard|transition|rhythm|cut\\b")) {
            append(seconds <= 5 ? phrase("短镜头内突出一个视觉重点。", "Keep a single visual focus in this short shot.")
                    : phrase("先交代起始状态，展开主要变化，结尾留出辨认时间。",
                    "Establish the initial state, develop the main change, then give the ending time to read."));
        }
        if (!first && has("跑|飞|疾驰|奔|\\b(run|fly|race)") && !has("镜|固定|静止|机位|不动|camera|static|locked|pan\\b|zoom|dolly")) {
            append(phrase("沿运动方向留出空间，视点随主体平稳移动。",
                    "Allow lead room and track the subject smoothly along its path."));
        }
        if (!has("故障|变形|突变|闪烁|跳切|glitch|morph|flicker|jump cut")) {
            append(phrase("未指定变化的主体特征保持一致，光影与运动连续。",
                    "Keep unchanged features consistent and carry lighting and motion across frames."));
        }
    }

    private String phrase(String zh, String en) {
        return chinese ? zh : en;
    }

    private boolean has(String pattern) {
        return Pattern.compile(pattern, Pattern.CASE_INSENSITIVE).matcher(text).find();
    }

    private void append(String sentence) {
        // Keep the user's entire prompt, even when only part of the creative brief fits.
        if (prompt.length() + 1 + sentence.length() <= 1500) prompt.append('\n').append(sentence);
    }
}
