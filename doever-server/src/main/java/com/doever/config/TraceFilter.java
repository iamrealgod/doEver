package com.doever.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class TraceFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(TraceFilter.class);

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String id = request.getHeader("X-Trace-Id");
        if (id == null || !id.matches("[a-zA-Z0-9_-]{1,64}")) {
            id = UUID.randomUUID().toString();
        }
        long start = System.nanoTime();
        response.setHeader("X-Trace-Id", id);
        try (var ignored = MDC.putCloseable("traceId", id)) {
            try {
                chain.doFilter(request, response);
            } finally {
                String path = request.getRequestURI().replaceFirst("/tts/audio/.*", "/tts/audio/**");
                log.info("{} {} {} {}ms", request.getMethod(), path,
                        response.getStatus(), (System.nanoTime() - start) / 1_000_000);
            }
        }
    }
}
