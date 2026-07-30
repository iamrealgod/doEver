package com.doever.common;

public enum ErrorCode {
    INVALID_INPUT(40000, "请求参数不合法"),
    SYSTEM(50000, "服务暂时不可用"),
    AI_UNAVAILABLE(11001, "AI 模型未配置"),
    AI_TIMEOUT(11002, "AI 请求超时"),
    AI_FAILED(11003, "AI 服务调用失败"),
    AI_EMPTY(11004, "AI 未返回有效内容"),
    TEST_REJECTED(10001, "已触发测试业务异常");

    public final int code;
    public final String message;

    ErrorCode(int code, String message) {
        this.code = code;
        this.message = message;
    }
}
