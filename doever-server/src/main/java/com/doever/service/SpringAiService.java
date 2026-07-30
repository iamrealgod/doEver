package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

@Service
class SpringAiService implements AiService {
    private final ChatClient client;

    SpringAiService(ObjectProvider<ChatModel> models) {
        ChatModel model = models.getIfAvailable();
        client = model == null ? null : ChatClient.create(model);
    }

    @Override
    public String chat(String message) {
        return chat(null, message);
    }

    @Override
    public String chat(String systemPrompt, String message) {
        if (!StringUtils.hasText(message)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
        if (client == null) {
            throw new BusinessException(ErrorCode.AI_UNAVAILABLE);
        }
        String content;
        try {
            var request = client.prompt();
            if (StringUtils.hasText(systemPrompt)) {
                request.messages(new SystemMessage(systemPrompt));
            }
            content = request.messages(new UserMessage(message)).call().content();
        } catch (RuntimeException exception) {
            for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
                if (cause instanceof SocketTimeoutException || cause instanceof HttpTimeoutException) {
                    throw new BusinessException(ErrorCode.AI_TIMEOUT);
                }
            }
            throw new BusinessException(ErrorCode.AI_FAILED);
        }
        if (!StringUtils.hasText(content)) {
            throw new BusinessException(ErrorCode.AI_EMPTY);
        }
        return content;
    }
}
