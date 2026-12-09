package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.Twin;
import com.doever.service.TwinChat;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.util.UUID;
import java.util.function.Consumer;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
public class TwinController {
    private final Twin twin;
    private final TwinChat chat;
    private final ObjectMapper json;
    private final boolean legacy;

    public TwinController(Twin twin, TwinChat chat, ObjectMapper json, @Value("${twin.legacy:false}") boolean legacy) {
        this.twin = twin;
        this.chat = chat;
        this.json = json;
        this.legacy = legacy;
    }

    public record Question(@NotBlank @Size(max = 500) String question,
                           @Pattern(regexp = "[a-z]{0,32}|lf-[0-9]{3,8}") String topic,
                           @Size(max = 12) List<@NotBlank @Size(max = 32) String> trail, UUID context) {}

    record Event(String phase, String text, TwinChat.Reply reply) {}

    @PostMapping("/api/twin/chat")
    public ApiResponse<TwinChat.Reply> chat(@Valid @RequestBody Question input) {
        return ApiResponse.ok(ask(input, phase -> {}));
    }

    private TwinChat.Reply ask(Question input, Consumer<String> phase) {
        String topic = input.topic() == null ? "" : input.topic();
        List<String> trail = input.trail() == null ? List.of() : input.trail();
        if (!legacy) return chat.ask(input.question(), topic, trail, input.context(), phase);
        if ((!topic.isEmpty() && !twin.hasTopic(topic)) || !trail.stream().allMatch(twin::hasTopic)) {
            throw new BusinessException(ErrorCode.TWIN_TOPIC);
        }
        var reply = twin.reply(input.question(), topic, trail);
        return new TwinChat.Reply(reply.answer(), reply.topic(), null, List.of());
    }

    @PostMapping("/api/twin/chat/stream")
    ResponseEntity<StreamingResponseBody> stream(@Valid @RequestBody Question input) {
        String trace = MDC.get("traceId");
        return ResponseEntity.ok().header("Content-Type", "application/x-ndjson;charset=UTF-8")
                .header("Cache-Control", "no-store, no-transform").header("X-Accel-Buffering", "no")
                .body(out -> {
                    try (var ignored = MDC.putCloseable("traceId", trace)) {
                        try {
                            var reply = ask(input, stage -> frame(out, ApiResponse.ok(new Event(stage, "", null))));
                            // 只分发通过整段证据校验的正文，分片不能截断代理对。
                            String answer = reply.answer();
                            for (int i = 0; i < answer.length();) {
                                int end = Math.min(i + 32, answer.length());
                                if (Character.isHighSurrogate(answer.charAt(end - 1))) end--;
                                frame(out, ApiResponse.ok(new Event("answer", answer.substring(i, end), null)));
                                i = end;
                            }
                            frame(out, ApiResponse.ok(new Event("done", "", reply)));
                        } catch (BusinessException e) {
                            frame(out, ApiResponse.error(e.error.code, e.error.message));
                        } catch (UncheckedIOException disconnected) {
                            throw disconnected.getCause();
                        }
                    }
                });
    }

    private void frame(OutputStream out, ApiResponse<?> response) {
        try {
            out.write(json.writeValueAsBytes(response));
            out.write('\n');
            out.flush();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
