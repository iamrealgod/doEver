package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import static com.doever.common.ErrorCode.INVALID_INPUT;

/** The same limits drive the composer, validation before charging and DashScope requests. */
public final class AgentGeneration {
    private AgentGeneration() {}

    public record Capability(List<String> ratios, List<String> resolutions, List<String> backgrounds,
                             List<Integer> durations, boolean reference, boolean firstFrame,
                             boolean lastFrame, boolean requiresReference, boolean negativePrompt) {}

    private static final List<String> IMAGE_RATIOS =
            List.of("auto", "1:1", "3:4", "4:3", "9:16", "16:9", "2:3", "3:2");
    private static final List<String> VIDEO_RATIOS = List.of("16:9", "9:16", "1:1", "4:3", "3:4");
    private static final Pattern RATIO_HINT = Pattern.compile("(?<!\\d)(\\d{1,2})\\s*[:：比]\\s*(\\d{1,2})(?!\\d)");
    private static final Pattern ORIENTATION = Pattern.compile("横[版屏向]|竖[版屏向]|方形画[幅面]|正方形");
    private static final List<String> BACKGROUNDS = List.of("auto", "opaque", "transparent");
    private static final List<String> VIDEO_RESOLUTIONS = List.of("720P", "1K");
    private static final List<Integer> DURATIONS = IntStream.rangeClosed(3, 15).boxed().toList();
    private static final Capability TEXT_VIDEO = new Capability(VIDEO_RATIOS, VIDEO_RESOLUTIONS, List.of(),
            DURATIONS, false, false, false, false, true);
    private static final Map<String, Capability> MODELS = Map.of(
            "qwen-image-2.0-pro", new Capability(IMAGE_RATIOS, List.of("1K", "2K"), BACKGROUNDS,
                    List.of(), true, false, false, false, true),
            "wan2.6-t2i", new Capability(IMAGE_RATIOS, List.of("1280", "1440"), BACKGROUNDS,
                    List.of(), false, false, false, false, true),
            "wan2.6-t2v", TEXT_VIDEO,
            "wan2.7-t2v", TEXT_VIDEO,
            "wan2.7-i2v-2026-04-25", new Capability(List.of("auto"), VIDEO_RESOLUTIONS, List.of(),
                    DURATIONS, false, true, true, true, true));

    public static Capability capability(String model) {
        return MODELS.get(model);
    }

    public static Map<String, Capability> capabilities() {
        return MODELS;
    }

    static void validate(ObjectNode job) {
        var capability = capability(job.path("model").asText());
        if (capability == null) throw new BusinessException(INVALID_INPUT);
        boolean video = !capability.durations().isEmpty();
        String ratio = switch (job.path("ratio").asText("")) {
            case "wide" -> "16:9";
            case "portrait" -> "9:16";
            case "square" -> "1:1";
            default -> job.path("ratio").asText(capability.ratios().getFirst());
        };
        String resolution = job.path("resolution").asText(capability.resolutions().getFirst());
        String background = job.path("background").asText("auto");
        boolean reference = job.hasNonNull("reference");
        boolean tail = job.hasNonNull("lastFrame");
        if (!(video ? "video" : "image").equals(job.path("kind").asText())
                || !capability.ratios().contains(ratio)
                || !capability.resolutions().contains(resolution)
                || reference && (!(capability.reference() || capability.firstFrame())
                    || job.path("reference").asText("").isBlank())
                || capability.requiresReference() && !reference
                || tail && (!capability.lastFrame() || !reference || job.path("lastFrame").asText("").isBlank()))
            throw new BusinessException(INVALID_INPUT);
        if (video) {
            var duration = job.path("duration");
            int seconds = job.hasNonNull("duration") ? duration.asInt() : 5;
            if (!"auto".equals(background) || !capability.durations().contains(seconds)
                    || job.hasNonNull("duration") && !duration.isIntegralNumber())
                throw new BusinessException(INVALID_INPUT);
            job.put("duration", seconds).remove("background");
        } else {
            if (job.hasNonNull("duration") || !capability.backgrounds().contains(background))
                throw new BusinessException(INVALID_INPUT);
            job.put("background", background).remove("duration");
            String selected = "auto".equals(ratio) ? imageRatioHint(job.path("prompt").asText()) : ratio;
            if (selected != null) {
                String[] parts = selected.split(":");
                job.put("aspect", Double.parseDouble(parts[0]) / Double.parseDouble(parts[1]));
            } else if (!reference) {
                job.put("aspect", 1.0);
            }
        }
        job.put("ratio", ratio).put("resolution", resolution);
    }

    private static String imageRatioHint(String text) {
        var ratios = RATIO_HINT.matcher(text);
        while (ratios.find()) {
            String ratio = ratios.group(1) + ":" + ratios.group(2);
            if (IMAGE_RATIOS.contains(ratio)) return ratio;
        }
        var orientation = ORIENTATION.matcher(text);
        if (!orientation.find()) return null;
        return switch (orientation.group().charAt(0)) {
            case '横' -> "16:9";
            case '竖' -> "9:16";
            default -> "1:1";
        };
    }

    static ObjectNode request(ObjectNode job, String reference, String firstFrame, String lastFrame) {
        String model = job.path("model").asText();
        String prompt = job.path("optimizedPrompt").asText(job.path("prompt").asText());
        String negative = job.path("negativePrompt").asText("");
        String ratio = job.path("ratio").asText();
        String resolution = job.path("resolution").asText();
        var request = JsonNodeFactory.instance.objectNode().put("model", model);
        var input = request.putObject("input");
        var params = request.putObject("parameters").put("prompt_extend", false);
        boolean video = "video".equals(job.path("kind").asText());
        if (!negative.isBlank() && capability(model).negativePrompt())
            (video ? input : params).put("negative_prompt", negative);
        if (video) {
            input.put("prompt", prompt);
            params.put("duration", job.path("duration").asInt());
            boolean hd = "1K".equals(resolution);
            if ("wan2.6-t2v".equals(model)) {
                params.put("size", legacyVideoSize(ratio, hd));
            } else {
                params.put("resolution", hd ? "1080P" : "720P");
                if (capability(model).firstFrame()) {
                    var media = input.putArray("media");
                    media.addObject().put("type", "first_frame").put("url", firstFrame);
                    if (lastFrame != null) media.addObject().put("type", "last_frame").put("url", lastFrame);
                } else {
                    params.put("ratio", ratio);
                }
            }
        } else {
            params.put("n", 1).put("size", imageSize(resolution, job.path("aspect").asDouble(1)));
            var content = input.putArray("messages").addObject().put("role", "user").putArray("content");
            if (reference != null) content.addObject().put("image", reference);
            content.addObject().put("text", prompt);
        }
        return request;
    }

    // Wan 2.6 accepts only these pixel pairs, including its non-exact 4:3 and 3:4 presets.
    private static String legacyVideoSize(String ratio, boolean hd) {
        return switch (ratio) {
            case "16:9" -> hd ? "1920*1080" : "1280*720";
            case "9:16" -> hd ? "1080*1920" : "720*1280";
            case "1:1" -> hd ? "1440*1440" : "960*960";
            case "4:3" -> hd ? "1632*1248" : "1088*832";
            case "3:4" -> hd ? "1248*1632" : "832*1088";
            default -> throw new BusinessException(INVALID_INPUT);
        };
    }

    private static String imageSize(String resolution, double aspect) {
        // Wan's lower tier has a strict minimum area. Round up there and down at both models' maximum.
        int edge = switch (resolution) {
            case "1K" -> 1024;
            case "2K" -> 2048;
            default -> Integer.parseInt(resolution);
        };
        double scale = Math.sqrt(aspect);
        int width = pixels(edge * scale, edge == 1280);
        int height = pixels(edge / scale, edge == 1280);
        return width + "*" + height;
    }

    private static int pixels(double value, boolean roundUp) {
        return 16 * (int) (roundUp ? Math.ceil(value / 16) : Math.floor(value / 16));
    }
}
