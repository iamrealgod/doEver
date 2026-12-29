package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.exception.BusinessException;
import com.doever.service.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.slf4j.MDC;
import static com.doever.common.ErrorCode.*;

@RestController
@RequestMapping("/api/agent")
public class AgentController {
    private final AgentAccess access;
    private final DailyGuest guest;
    private final AgentStore db;
    private final AgentModels models;
    private final AgentLoop loop;
    private final AgentMedia media;
    private final ObjectMapper json;

    public AgentController(AgentAccess access, AgentStore db, AgentModels models, AgentMedia media,
                           ObjectMapper json, AgentLoop loop, DailyGuest guest) {
        this.guest = guest;
        this.loop = loop;
        this.access = access;
        this.db = db;
        this.models = models;
        this.media = media;
        this.json = json;
    }

    record Login(@NotBlank @Size(max = 512) String password) {}
    record GuestSetting(@NotNull Boolean enabled) {}
    record GuestCode(@NotNull @Pattern(regexp = "G-[A-Z0-9]{6}") String code) {}
    record Account(@NotNull @Pattern(regexp = "[a-f0-9-]{36}|") String id, @NotBlank @Size(max = 60) String name,
                   boolean unlimited, boolean enabled, LocalDate expires, @Min(0) int chat, @Min(0) int image, @Min(0) int video,
                   @NotNull @Size(max = 100) List<@NotBlank @Size(max = 80) String> models) {}
    record Retention(@Min(1) @Max(3650) int image, @Min(1) @Max(3650) int video) {}
    record Custom(@NotNull @Pattern(regexp = "custom-[a-f0-9-]{36}|") String id,
                  @NotBlank @Size(max = 60) String name, @NotBlank @Size(max = 256) String url,
                  @NotBlank @Size(max = 120) String model, @NotNull @Size(max = 1024) String secret, boolean enabled) {}
    record Message(@NotNull @Pattern(regexp = "system|assistant|user") String role, @NotBlank @Size(max = 16000) String content) {}
    record Chat(boolean tools, boolean thinking, @NotBlank @Size(max = 80) String model, @NotEmpty @Size(max = 32) List<@NotNull @Valid Message> messages) {}
    record Entry(@NotNull @Pattern(regexp = "role|thread") String kind, @NotBlank @Size(max = 64) String id,
                 @NotBlank @Size(max = 500000) String content) {}
    record Generation(@NotNull UUID id, @NotBlank @Size(max = 80) String model,
                      @NotNull @Pattern(regexp = "image|video") String kind,
                      @NotBlank @Size(max = 1500) String prompt,
                      @NotBlank @Size(max = 16) String ratio, @Size(max = 12) String resolution,
                      @Size(max = 16) String background, @Min(3) @Max(15) Integer duration,
                      @Min(0) Integer position,
                      @NotBlank @Size(max = 64) String thread) {}
    record Retry(@NotNull UUID id, @NotNull UUID retryOf, @NotBlank @Size(max = 64) String thread,
                 @Min(0) int position) {}

    @GetMapping("/guest")
    ResponseEntity<ApiResponse<DailyGuest.Offer>> guest() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(guest.offer()));
    }

    @PostMapping("/guest/session")
    ResponseEntity<ApiResponse<String>> session(@Valid @RequestBody GuestCode input) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ApiResponse.ok(guest.session(input.code)));
    }

    @PostMapping("/admin/guest")
    ApiResponse<Void> configureGuest(@RequestHeader(value = "X-Admin", defaultValue = "") String token,
                                     @Valid @RequestBody GuestSetting data) {
        access.admin(token);
        guest.configure(data.enabled);
        return ApiResponse.ok(null);
    }

    @PostMapping("/admin/login")
    ApiResponse<?> login(@Valid @RequestBody Login data) {
        return ApiResponse.ok(access.login(data.password));
    }

    @PostMapping("/admin/logout")
    ApiResponse<?> logout(@RequestHeader("X-Admin") String token) {
        access.logout(token);
        return ApiResponse.ok(null);
    }

    @GetMapping("/admin")
    ApiResponse<?> dashboard(@RequestHeader("X-Admin") String token) {
        access.admin(token);
        var accounts = db.list("", "account");
        for (var account : accounts) {
            account.remove("hash");
            account.set("usage", access.usage(account.path("id").asText()));
        }
        var custom = db.list("", "model");
        custom.forEach(m -> m.remove("secret"));
        return ApiResponse.ok(Map.of("accounts", accounts, "custom", custom,
                "models", models.models(), "retention", media.retention(), "guestEnabled", guest.enabled()));
    }

    @PostMapping("/admin/account")
    synchronized ApiResponse<?> account(@RequestHeader("X-Admin") String token, @Valid @RequestBody Account form) {
        access.admin(token);
        ObjectNode item = json.valueToTree(form);
        String code = "";
        String hash;
        if (form.id.isEmpty()) {
            code = UUID.randomUUID().toString();
            hash = AgentAccess.digest(code);
            item.put("id", UUID.randomUUID().toString());
        } else {
            hash = db.list("", "account").stream().filter(a -> form.id.equals(a.path("id").asText()))
                    .findFirst().orElseThrow(() -> new BusinessException(INVALID_INPUT)).path("hash").asText();
        }
        synchronized (access) {
            if (form.unlimited && db.list("", "account").stream().anyMatch(a ->
                    a.path("unlimited").asBoolean() && !form.id.equals(a.path("id").asText())))
                throw new BusinessException(INVALID_INPUT);
            db.put("", "account", hash, item.put("hash", hash));
        }
        return ApiResponse.ok(code);
    }

    @PostMapping("/admin/retention")
    ApiResponse<?> retention(@RequestHeader("X-Admin") String token, @Valid @RequestBody Retention data) {
        access.admin(token);
        db.put("", "settings", "days", json.valueToTree(data));
        return ApiResponse.ok(null);
    }

    @PostMapping("/admin/model")
    ApiResponse<?> model(@RequestHeader("X-Admin") String token, @Valid @RequestBody Custom data) {
        access.admin(token);
        models.save(data.id.isEmpty() ? "custom-" + UUID.randomUUID() : data.id, data.name, data.url,
                data.model, data.secret, data.enabled);
        return ApiResponse.ok(null);
    }

    @GetMapping("/usage")
    ApiResponse<?> usage(@RequestHeader("X-Agent") String code) {
        var user = access.user(code);
        return ApiResponse.ok(access.usage(user.path("id").asText()));
    }

    @GetMapping("/state")
    ApiResponse<?> state(@RequestHeader("X-Agent") String code) {
        var user = access.user(code);
        String owner = user.path("id").asText();
        return ApiResponse.ok(Map.of("deepSeekThinking", models.deepSeekThinking(), "user", user, "usage", access.usage(owner), "models", models.models(),
                "roles", db.list(owner, "role"), "threads", db.list(owner, "thread"),
                "works", media.works(owner)));
    }

    @GetMapping("/generation/capabilities")
    ApiResponse<?> capabilities() {
        return ApiResponse.ok(AgentGeneration.capabilities());
    }

    @PostMapping("/entry")
    ApiResponse<?> save(@RequestHeader("X-Agent") String code, @Valid @RequestBody Entry entry) {
        String owner = access.active(code).path("id").asText();
        try {
            var content = json.readTree(entry.content);
            if (!entry.id.equals(content.path("id").asText()) || !content.path("model").isTextual())
                throw new BusinessException(INVALID_INPUT);
            if ("thread".equals(entry.kind)) {
                if (!content.path("messages").isArray() || !content.path("title").isTextual()
                        || !content.path("role").isTextual() || !content.path("local").isBoolean()
                        || (content.path("local").asBoolean() && !content.path("sync").asBoolean()))
                    throw new BusinessException(INVALID_INPUT);
                for (var message : content.path("messages")) {
                    if (!message.path("content").isTextual()
                            || !Set.of("user", "assistant").contains(message.path("role").asText()))
                        throw new BusinessException(INVALID_INPUT);
                }
            } else if (!content.path("name").isTextual() || !content.path("prompt").isTextual()
                    || !content.path("avatar").isTextual()) {
                throw new BusinessException(INVALID_INPUT);
            }
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) {
            throw new BusinessException(INVALID_INPUT);
        }
        db.put(owner, entry.kind, entry.id, json.valueToTree(entry));
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/entry/{kind}/{id}")
    ApiResponse<?> delete(@RequestHeader("X-Agent") String code, @PathVariable String kind, @PathVariable String id) {
        if (!Set.of("thread", "role").contains(kind)) throw new BusinessException(INVALID_INPUT);
        db.delete(access.active(code).path("id").asText(), kind, id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/chat")
    ApiResponse<?> chat(@RequestHeader("X-Agent") String code, @Valid @RequestBody Chat data) {
        access.active(code);
        models.require(data.model, "chat");
        access.charge(code, data.model, "chat");
        return ApiResponse.ok(data.model.equals("local") ? "" : models.chat(data.model, data.messages));
    }

    @GetMapping("/ollama")
    ApiResponse<?> ollama(@RequestHeader("X-Agent") String code) {
        var user = access.active(code);
        if (java.util.stream.StreamSupport.stream(user.path("models").spliterator(), false)
                .noneMatch(v -> "ollama".equals(v.asText()))) throw new BusinessException(AGENT_LIMIT);
        return ApiResponse.ok(models.ollamaInfo());
    }

    @PostMapping("/chat/stream")
    ResponseEntity<StreamingResponseBody> stream(@RequestHeader("X-Agent") String code, @Valid @RequestBody Chat data) {
        access.active(code);
        if ("local".equals(data.model)) throw new BusinessException(INVALID_INPUT);
        models.require(data.model, "chat");
        access.charge(code, data.model, "chat");
        String trace = MDC.get("traceId");
        return ResponseEntity.ok().header("Content-Type", "application/x-ndjson;charset=UTF-8")
                .header("Cache-Control", "no-store, no-transform").header("X-Accel-Buffering", "no")
                .body(out -> {
                    List<?> messages = data.tools
                            ? loop.run(code, data.model, json.valueToTree(data.messages), out, trace)
                            : data.messages;
                    models.stream(data.model, messages, data.thinking, out, json, trace);
                });
    }

    @PostMapping(value = "/generate", consumes = "application/json")
    ApiResponse<?> generate(@RequestHeader("X-Agent") String code, @Valid @RequestBody Generation data) {
        var owner = access.active(code).path("id").asText();
        return ApiResponse.ok(media.submit(code, owner, json.valueToTree(data)));
    }

    @PostMapping(value = "/generate", consumes = "multipart/form-data")
    ApiResponse<?> generateWithImages(@RequestHeader("X-Agent") String code, @Valid @RequestPart Generation job,
                                     @RequestPart MultipartFile reference,
                                     @RequestPart(required = false) MultipartFile lastFrame) {
        var owner = access.active(code).path("id").asText();
        return ApiResponse.ok(media.submit(code, owner, json.valueToTree(job), reference, lastFrame));
    }

    @PostMapping("/generate/retry")
    ApiResponse<?> retry(@RequestHeader("X-Agent") String code, @Valid @RequestBody Retry data) {
        var owner = access.active(code).path("id").asText();
        return ApiResponse.ok(media.retry(code, owner, json.valueToTree(data)));
    }

    @GetMapping("/works")
    ApiResponse<?> works(@RequestHeader("X-Agent") String code) {
        return ApiResponse.ok(media.works(access.user(code).path("id").asText()));
    }

    @GetMapping("/works/{id}")
    ApiResponse<?> file(@RequestHeader("X-Agent") String code, @PathVariable String id,
                        @RequestParam(defaultValue = "false") boolean download) {
        return ApiResponse.ok(media.url(access.user(code).path("id").asText(), id, download));
    }
}
