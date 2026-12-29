package com.doever.common;

public enum ErrorCode {
    LEDGER_UNCLEAR(15001, "没能确认每笔收支，请说清项目和金额，或改用手动记账"),
    LEDGER_FAILED(15002, "记账模型未返回有效结果，请重试或手动记账"),
    LEDGER_BUSY(15003, "记账识别繁忙，请稍后重试"),
    TWIN_TOPIC(14001, "话题已更新，请开始新对话"),
    TWIN_MODEL(14002, "分身模型暂不可用，请稍后重试"),
    TWIN_KNOWLEDGE(14003, "公开资料暂不可用，请稍后重试"),
    TWIN_BUSY(14004, "分身正在回答其他问题，请稍后重试"),
    AGENT_DENIED(13001, "凭证无效、已停用或服务未配置"),
    AGENT_LIMIT(13002, "访问码已过期、模型未授权或今日额度已用完"),
    AGENT_STORAGE(13003, "作品存储未配置或文件不可用"),
    AGENT_MODEL(13004, "模型暂不可用，请检查配置或稍后重试"),
    AGENT_DATABASE(13005, "智能助手数据暂不可用"),
    AGENT_REFERENCE(13006, "请使用宽高 360 至 4096 像素、5 MB 以内的 JPG 或 PNG 图片"),
    AGENT_REFERENCE_EXPIRED(13007, "原素材已过期，请重新上传"),
    GUEST_TOOL_LIMIT(13006, "此功能的今日游客额度已用完，请使用个人码或明天再试"),
    CLOUD_SPEECH(12024, "语音合成失败，请检查百炼服务或额度"),
    ASR_FORMAT(12019, "音频无法读取，请使用 8 MB 以内的 MP3、WAV 或 M4A"),
    ASR_LONG(12020, "音频超过 5 分钟，请分段转写"),
    ASR_EMPTY(12021, "未听清人声，请靠近麦克风重录"),
    ASR_FAILED(12022, "转写服务暂不可用，请稍后重试"),
    ASR_BUSY(12023, "正在处理其他录音，请稍后重试"),
    IMAGE_INVALID(12015, "请使用清晰的 JPG 或 PNG 图片，最大 3 MB、1600 万像素"),
    IMAGE_EMPTY(12016, "未识别到文字，请靠近拍摄或换一张图"),
    IMAGE_LONG(12017, "内容太长，请分段拍摄，每次不超过 2000 字"),
    IMAGE_FAILED(12018, "图片识别失败，请检查视觉模型后重试"),
    WEB_DENIED(12014, "网站拒绝服务器访问，请在浏览器打开文章，复制正文后使用文字转语音"),
    WEB_VERIFY(12013, "网站要求安全验证，请在浏览器打开文章，复制正文后使用文字转语音"),
    WEB_URL(12008, "请使用公开网页的 HTTP 或 HTTPS 域名链接"),
    WEB_FETCH(12009, "网页读取失败，请检查链接或改用文字输入"),
    WEB_EMPTY(12010, "未找到足够的公开正文，请改用文字输入"),
    WEB_LONG(12011, "正文超过 24000 字，请分段使用文字输入"),
    WEB_SCRIPT(12012, "模型未能生成有效中文讲稿，请重试"),
    INVALID_INPUT(40000, "请求参数不合法"),
    TTS_STORAGE(12005, "音频存储不可用，请检查 OSS 配置或权限"),
    TTS_ACTIVE(12007, "任务生成中，暂不能删除"),
    TTS_DATABASE(12006, "朗读记录暂时不可用"),
    TTS_ACCESS(12001, "个人访问码无效、已停用或已过期"),
    TTS_LINK(12029, "旧账号已关联或目标已有记录、用量或自定义额度，请刷新后核对"),
    TTS_BUSY(12002, "朗读队列已满，请稍后重试"),
    TTS_MISSING(12003, "任务或音频不存在或已过期"),
    TTS_USES(12025, "生成次数已用完或已有任务占用剩余次数"),
    TTS_MINUTES(12026, "剩余时长不足，请缩短稿件或增加累计额度"),
    TTS_TASK_LENGTH(12027, "语音超过单次时长上限，请分段生成"),
    TTS_TEXT_LENGTH(12028, "替换读音后超过 2000 字，请缩短稿件或调整术语"),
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
