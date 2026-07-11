package com.doever.exception;

import com.doever.common.ErrorCode;

public class BusinessException extends RuntimeException {
    public final ErrorCode error;

    public BusinessException(ErrorCode error) {
        super(error.message);
        this.error = error;
    }
}
