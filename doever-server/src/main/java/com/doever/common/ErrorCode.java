package com.doever.common;

public enum ErrorCode {
    INVALID_INPUT(40000, "请求参数不合法"),
    SYSTEM(50000, "服务暂时不可用"),
    TEST_REJECTED(10001, "已触发测试业务异常");

    public final int code;
    public final String message;

    ErrorCode(int code, String message) {
        this.code = code;
        this.message = message;
    }
}
