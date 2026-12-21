package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.service.LedgerParser;
import com.doever.service.TtsAccess;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/ledger")
public class LedgerController {
    private final LedgerParser parser;
    private final TtsAccess access;

    public LedgerController(LedgerParser parser, TtsAccess access) {
        this.parser = parser;
        this.access = access;
    }

    public record Input(@NotBlank @Size(max = 500) String text, @NotBlank @Size(max = 10) String today) {
        @AssertTrue
        public boolean isValidDate() {
            try {
                return today != null && today.length() == 10 && LocalDate.parse(today).getYear() >= 1900;
            } catch (DateTimeParseException ex) {
                return false;
            }
        }
    }

    @PostMapping("/parse")
    public ApiResponse<LedgerParser.Result> parse(
            @RequestHeader(value = "X-TTS-Code", defaultValue = "") String code,
            @Valid @RequestBody Input input) {
        access.requireTool(code, "ledger");
        return ApiResponse.ok(parser.parse(input.text(), LocalDate.parse(input.today())));
    }
}
