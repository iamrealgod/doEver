package com.doever.controller;

import com.doever.common.ApiResponse;
import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDateTime;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TestController {
    public record Result(String name, LocalDateTime time) {}

    @GetMapping("/api/test")
    public ApiResponse<Result> test(
            @RequestParam(defaultValue = "success") @Pattern(regexp = "success|error") String mode) {
        if ("error".equals(mode)) {
            throw new BusinessException(ErrorCode.TEST_REJECTED);
        }
        return ApiResponse.ok(new Result("DoEver", LocalDateTime.now()));
    }
}
