package com.doever.service;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;

@Component
class BreezeClient {
    private final RestClient client;
    private final String cfg;

    String cfg() {
        return cfg;
    }

    BreezeClient(RestClient.Builder builder, @Value("${tts.url:http://127.0.0.1:8137}") String url,
                 @Value("${tts.cfg-scale:1}") int scale) {
        if (scale != 1 && scale != 3) throw new IllegalArgumentException("CFG must be 1 or 3");
        cfg = Integer.toString(scale);
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofMinutes(5));
        client = builder.baseUrl(url).requestFactory(factory).build();
    }

    void synthesize(String text, String instruction, Path voice, OutputStream output) {
        var form = new LinkedMultiValueMap<String, Object>();
        form.add("text", text);
        form.add("instruction", instruction);
        form.add("ref_audio", new FileSystemResource(voice));
        form.add("ref_text", "你好，欢迎来到今天的学习时间。让我们一起梳理思路，找到问题的答案。");
        form.add("cfg_scale", cfg);
        client.post().uri("/v1/audio/speech").contentType(MediaType.MULTIPART_FORM_DATA)
                .body(form).exchange((request, response) -> {
                    var headers = response.getHeaders();
                    if (!response.getStatusCode().is2xxSuccessful()
                            || !"24000".equals(headers.getFirst("X-Sample-Rate"))
                            || !"s16le".equalsIgnoreCase(headers.getFirst("X-Sample-Format"))) {
                        throw new IOException("Invalid Breeze response");
                    }
                    long size = response.getBody().transferTo(output);
                    if (size == 0 || size % 2 != 0) {
                        throw new IOException("Invalid PCM");
                    }
                    return null;
                });
    }
}
