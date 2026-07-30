package com.doever.config;

import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.util.StringUtils;

public class AiEnvironmentPostProcessor implements EnvironmentPostProcessor {
    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String provider = environment.getRequiredProperty("ai.provider");
        if (!"deepseek".equals(provider) && !"ollama".equals(provider)) {
            throw new IllegalArgumentException("ai.provider 必须为 deepseek 或 ollama");
        }
        if (!StringUtils.hasText(environment.getProperty("ai." + provider + ".api-key"))) {
            environment.getPropertySources().addLast(
                    new MapPropertySource("aiDefaults", Map.of("spring.ai.model.chat", "none")));
        }
    }
}
