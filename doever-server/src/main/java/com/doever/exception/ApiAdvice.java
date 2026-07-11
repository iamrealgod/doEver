package com.doever.exception;

import com.doever.common.ApiResponse;
import com.doever.common.ErrorCode;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiAdvice {
    private static final Logger log = LoggerFactory.getLogger(ApiAdvice.class);

    @ExceptionHandler(BusinessException.class)
    ApiResponse<Void> business(BusinessException ex) {
        log.warn("Business error {}", ex.error.code);
        return ApiResponse.error(ex.error.code, ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiResponse<Void>> handle(Exception ex) {
        int status = ex instanceof ErrorResponse error ? error.getStatusCode().value() : 500;
        if (ex instanceof ConstraintViolationException
                || ex instanceof org.springframework.http.converter.HttpMessageNotReadableException
                || ex instanceof org.springframework.beans.TypeMismatchException) {
            status = 400;
        }
        if (status >= 500) {
            log.error("Request failed", ex);
            return ResponseEntity.status(status).body(ApiResponse.error(
                    ErrorCode.SYSTEM.code, ErrorCode.SYSTEM.message));
        }
        log.warn("Client error {} {}", status, ex.getClass().getSimpleName());
        String message = switch (status) {
            case 400 -> ErrorCode.INVALID_INPUT.message;
            case 404 -> "资源不存在";
            case 405 -> "请求方法不支持";
            default -> "请求失败";
        };
        return ResponseEntity.status(status).body(ApiResponse.error(status * 100, message));
    }
}
