package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.service.AgentAccess;
import com.doever.service.TtsAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/agent/admin/tts")
public class TtsAdminController {
    private final AgentAccess admin;
    private final TtsAccess access;

    public TtsAdminController(AgentAccess admin, TtsAccess access) {
        this.admin = admin;
        this.access = access;
    }

    record Form(@NotNull @Pattern(regexp = "[a-f0-9-]{36}") String id,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxUses,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxMinutes,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxMinutesPerTask) {}

    record Link(@NotNull @Pattern(regexp = "[a-f0-9-]{36}") String id,
                @NotNull @Pattern(regexp = "legacy|[a-f0-9-]{36}") String legacyId) {}

    @GetMapping
    ApiResponse<TtsAccess.Accounts> accounts(@RequestHeader(value = "X-Admin", defaultValue = "") String token) {
        admin.admin(token);
        return ApiResponse.ok(access.accounts());
    }

    @PostMapping
    ApiResponse<Void> save(@RequestHeader(value = "X-Admin", defaultValue = "") String token,
                           @Valid @RequestBody Form form) {
        admin.admin(token);
        access.save(form.id, form.maxUses.intValueExact(), form.maxMinutes.intValueExact(), form.maxMinutesPerTask.intValueExact());
        return ApiResponse.ok(null);
    }

    @PostMapping("/link")
    ApiResponse<Void> link(@RequestHeader(value = "X-Admin", defaultValue = "") String token,
                           @Valid @RequestBody Link link) {
        admin.admin(token);
        access.link(link.id, link.legacyId);
        return ApiResponse.ok(null);
    }
}
