package com.doever.service;

public interface AiService {
    String chat(String message);

    String chat(String systemPrompt, String message);
}
