package com.doever.common;

public enum ErrorCode {
    WEB_DENIED(12014, "网站拒绝服务器访问，请在浏览器打开文章，复制正文后使用文字转语音"),
    WEB_VERIFY(12013, "网站要求安全验证，请在浏览器打开文章，复制正文后使用文字转语音"),
    WEB_URL(12008, "请使用公开网页的 HTTP 或 HTTPS 域名链接"),
    WEB_FETCH(12009, "网页读取失败，请检查链接或改用文字输入"),
    WEB_EMPTY(12010, "未找到足够的公开正文，请改用文字输入"),
    WEB_LONG(12011, "正文超过 24000 字，请分段使用文字输入"),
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
