package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.service.TtsAccess;
import com.doever.service.TtsService;
import com.doever.service.TranscriptionService;
import com.doever.service.SpeechAnalysis;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Map;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tts")
public class TtsController {
    private final TtsService service;
    private final TtsAccess access;
    private final SpeechAnalysis analysis;
    private final TranscriptionService transcription;

    public TtsController(TtsService service, SpeechAnalysis analysis, TranscriptionService transcription,
                         TtsAccess access) {
        this.service = service;
        this.analysis = analysis;
        this.transcription = transcription;
        this.access = access;
    }

    @GetMapping("/quota")
    public ApiResponse<TtsAccess.Quota> quota(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code) {
        return ApiResponse.ok(access.quota(access.require(code)));
    }

    public record Input(@NotBlank @Size(max = 2000) String text, @NotBlank String voiceId,
                        Boolean semanticEnabled,
                        @Size(max = 40) Map<@NotBlank @Size(max = 60) String,
                        @NotBlank @Size(max = 80) String> terms) {}
    public record WebInput(@NotBlank @Size(max = 2048) String url, @NotBlank String voiceId,
                        Boolean semanticEnabled,
                        @Size(max = 40) Map<@NotBlank @Size(max = 60) String,
                        @NotBlank @Size(max = 80) String> terms) {}
    public record Playback(@NotNull @DecimalMin("0") @DecimalMax("86400") Double position,
                           @NotNull Boolean bookmarked) {}

    @GetMapping("/voices")
    public ApiResponse<List<TtsService.Voice>> voices(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code) {
        access.require(code);
        return ApiResponse.ok(service.voices());
    }

    public record AudioInput(@NotBlank @Size(max = 11184812) String audio) {}

    @PostMapping("/transcribe")
    public ApiResponse<String> transcribe(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody AudioInput input) {
        access.requireTool(code, "transcribe");
        return ApiResponse.ok(transcription.transcribe(input.audio()));
    }

    public record ImageInput(@NotBlank @Size(max = 4194304) String image) {}

    @PostMapping("/recognize")
    public ApiResponse<String> recognize(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody ImageInput input) {
        access.requireTool(code, "recognize");
        return ApiResponse.ok(analysis.recognize(input.image()));
    }

    @PostMapping("/tasks")
    public ApiResponse<TtsService.State> create(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody Input input) {
        return ApiResponse.ok(service.submit(access.require(code), input.text(), input.voiceId(),
                input.terms() == null ? Map.of() : input.terms()));
    }

    @PostMapping("/web-tasks")
    public ApiResponse<TtsService.State> createWeb(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody WebInput input) {
        return ApiResponse.ok(service.submitWeb(access.require(code), input.url(), input.voiceId(),
                input.terms() == null ? Map.of() : input.terms()));
    }

    @GetMapping("/tasks/{id}")
    public ApiResponse<TtsService.State> status(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code, @PathVariable String id) {
        return ApiResponse.ok(service.status(access.require(code), id));
    }

    @GetMapping("/tasks")
    public ApiResponse<List<TtsService.State>> history(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @RequestParam(defaultValue = "0") @Min(0) int offset,
            @RequestParam(defaultValue = "false") boolean resume) {
        return ApiResponse.ok(service.history(access.require(code), offset, resume));
    }

    @DeleteMapping("/tasks/{id}")
    public ApiResponse<Void> remove(@RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
                                    @PathVariable String id) {
        service.remove(access.require(code), id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/tasks/{id}/playback")
    public ApiResponse<Void> playback(@RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
                                      @PathVariable String id, @Valid @RequestBody Playback playback) {
        service.playback(access.require(code), id, playback.position(), playback.bookmarked());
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
