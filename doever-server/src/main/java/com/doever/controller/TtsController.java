package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.doever.service.TtsService;
import com.doever.service.TranscriptionService;
import com.doever.service.SpeechAnalysis;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tts")
public class TtsController {
    private final TtsService service;
    private final String secret;
    private final SpeechAnalysis analysis;
    private final TranscriptionService transcription;

    public TtsController(TtsService service, SpeechAnalysis analysis, TranscriptionService transcription,
                         @Value("${tts.access-code:}") String secret) {
        this.service = service;
        this.analysis = analysis;
        this.transcription = transcription;
        this.secret = secret;
    }

    private void authorize(String code) {
        if (secret.isBlank() || !MessageDigest.isEqual(secret.getBytes(StandardCharsets.UTF_8),
                code.getBytes(StandardCharsets.UTF_8))) {
            throw new BusinessException(ErrorCode.TTS_ACCESS);
        }
    }

    public record Input(@NotBlank @Size(max = 2000) String text, @NotBlank String voiceId,
                        @NotNull Boolean semanticEnabled,
                        @Size(max = 40) Map<@NotBlank @Size(max = 60) String,
                        @NotBlank @Size(max = 80) String> terms) {}
    public record WebInput(@NotBlank @Size(max = 2048) String url, @NotBlank String voiceId,
                        @NotNull Boolean semanticEnabled,
                        @Size(max = 40) Map<@NotBlank @Size(max = 60) String,
                        @NotBlank @Size(max = 80) String> terms) {}
    public record Playback(@NotNull @DecimalMin("0") @DecimalMax("86400") Double position,
                           @NotNull Boolean bookmarked) {}

    @GetMapping("/voices")
    public ApiResponse<List<TtsService.Voice>> voices(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code) {
        authorize(code);
        return ApiResponse.ok(service.voices());
    }

    public record AudioInput(@NotBlank @Size(max = 11184812) String audio) {}

    @PostMapping("/transcribe")
    public ApiResponse<String> transcribe(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody AudioInput input) {
        authorize(code);
        return ApiResponse.ok(transcription.transcribe(input.audio()));
    }

    public record ImageInput(@NotBlank @Size(max = 4194304) String image) {}

    @PostMapping("/recognize")
    public ApiResponse<String> recognize(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody ImageInput input) {
        authorize(code);
        return ApiResponse.ok(analysis.recognize(input.image()));
    }

    @PostMapping("/tasks")
    public ApiResponse<TtsService.State> create(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody Input input) {
        authorize(code);
        return ApiResponse.ok(service.submit(input.text(), input.voiceId(), input.semanticEnabled(),
                input.terms() == null ? Map.of() : input.terms()));
    }

    @PostMapping("/web-tasks")
    public ApiResponse<TtsService.State> createWeb(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody WebInput input) {
        authorize(code);
        return ApiResponse.ok(service.submitWeb(input.url(), input.voiceId(), input.semanticEnabled(),
                input.terms() == null ? Map.of() : input.terms()));
    }

    @GetMapping("/tasks/{id}")
    public ApiResponse<TtsService.State> status(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code, @PathVariable String id) {
        authorize(code);
        return ApiResponse.ok(service.status(id));
    }

    @GetMapping("/tasks")
    public ApiResponse<List<TtsService.State>> history(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "false") boolean resume) {
        authorize(code);
        return ApiResponse.ok(service.history(offset, resume));
    }

    @DeleteMapping("/tasks/{id}")
    public ApiResponse<Void> remove(@RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
                                    @PathVariable String id) {
        authorize(code);
        service.remove(id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/tasks/{id}/playback")
    public ApiResponse<Void> playback(@RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
                                      @PathVariable String id, @Valid @RequestBody Playback playback) {
        authorize(code);
        service.playback(id, playback.position(), playback.bookmarked());
        return ApiResponse.ok(null);
    }

    @GetMapping("/audio/{token}")
    public ResponseEntity<Resource> audio(@PathVariable String token) {
        Resource audio = service.audio(token);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType(token.endsWith(".wav") ? "audio/wav" : "audio/mpeg"))
                .body(audio);
    }
}
