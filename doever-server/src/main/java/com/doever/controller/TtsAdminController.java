package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.service.AgentAccess;
import com.doever.service.TtsAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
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

    record Form(@NotNull @Pattern(regexp = "legacy|[a-f0-9-]{36}|") String id,
                @NotBlank @Size(max = 60) String name, @NotNull Boolean enabled,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxUses,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxMinutes,
                @NotNull @Positive @Max(Integer.MAX_VALUE) @Digits(integer = 10, fraction = 0) BigDecimal maxMinutesPerTask) {}

    @GetMapping
    ApiResponse<List<TtsAccess.Account>> accounts(@RequestHeader(value = "X-Admin", defaultValue = "") String token) {
        admin.admin(token);
        return ApiResponse.ok(access.accounts());
    }

    @PostMapping
    ApiResponse<String> save(@RequestHeader(value = "X-Admin", defaultValue = "") String token,
                             @Valid @RequestBody Form form) {
        admin.admin(token);
        return ApiResponse.ok(access.save(form.id, form.name, form.enabled, form.maxUses.intValueExact(),
                form.maxMinutes.intValueExact(), form.maxMinutesPerTask.intValueExact()));
    }
}
