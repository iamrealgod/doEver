package com.doever.config;

import java.time.Duration;
import java.util.List;
import org.springframework.ai.openai.api.OpenAiApi;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.ClientHttpRequestFactorySettings;
import org.springframework.boot.web.client.RestClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.web.client.ResponseErrorHandler;
import org.springframework.web.client.RestClient;

@Configuration(proxyBeanMethods = false)
public class AiConfig {
    @Bean
    @ConditionalOnProperty(name = "spring.ai.model.chat", havingValue = "openai", matchIfMissing = true)
    OpenAiApi openAiApi(Environment environment, ClientHttpRequestFactoryBuilder<?> factories,
            ClientHttpRequestFactorySettings settings, List<RestClientCustomizer> customizers,
            ResponseErrorHandler errorHandler) {
        String prefix = "ai." + environment.getRequiredProperty("ai.provider") + ".";
        var timeout = environment.getRequiredProperty(prefix + "read-timeout", Duration.class);
        var builder = RestClient.builder().requestFactory(factories.build(settings.withReadTimeout(timeout)));
        customizers.forEach(customizer -> customizer.customize(builder));
        return OpenAiApi.builder()
                .baseUrl(environment.getRequiredProperty(prefix + "base-url"))
                .completionsPath(environment.getRequiredProperty(prefix + "completions-path"))
                .apiKey(environment.getRequiredProperty(prefix + "api-key"))
                .restClientBuilder(builder)
                .responseErrorHandler(errorHandler)
                .build();
    }
}
