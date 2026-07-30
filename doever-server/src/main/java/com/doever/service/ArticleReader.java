package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import jakarta.annotation.PreDestroy;
import java.io.*;
import java.net.*;
import java.time.Duration;
import java.util.*;
import org.apache.hc.client5.http.impl.classic.*;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.client5.http.SystemDefaultDnsResolver;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class ArticleReader {
    public record Article(String title, String text) {}
    private record Page(URI next, Article article) {}
    private final CloseableHttpClient transport;
    private final RestClient client;

    ArticleReader(RestClient.Builder builder) {
        // Validate the addresses used by the socket, including after each redirect.
        var pool = PoolingHttpClientConnectionManagerBuilder.create()
                .setDnsResolver(new SystemDefaultDnsResolver() {
                    @Override
                    public InetAddress[] resolve(String host) throws UnknownHostException {
                        var addresses = Arrays.stream(super.resolve(host)).filter(ArticleReader::publicAddress)
                                .toArray(InetAddress[]::new);
                        if (addresses.length == 0) throw new UnknownHostException();
                        return addresses;
                    }
                }).build();
        transport = HttpClients.custom().setConnectionManager(pool).disableRedirectHandling()
                .disableCookieManagement().disableAutomaticRetries().disableContentCompression().build();
        var factory = new HttpComponentsClientHttpRequestFactory(transport);
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(8));
        client = builder.requestFactory(factory).build();
    }

    static boolean publicAddress(InetAddress address) {
        if (!(address instanceof Inet4Address) || address.isSiteLocalAddress() || address.isLoopbackAddress()
                || address.isLinkLocalAddress()) return false;
        byte[] bytes = address.getAddress();
        int a = bytes[0] & 255, b = bytes[1] & 255;
        return a > 0 && a < 224 && !(a == 100 && b >= 64 && b <= 127)
                && !(a == 198 && (b == 18 || b == 19)) && !(a == 192 && (b == 0 || b == 88))
                && !address.getHostAddress().equals("168.63.129.16");
    }

    public static URI validate(String value) {
        try {
            URI uri = URI.create(value);
            String host = uri.getHost();
            boolean secure = "https".equalsIgnoreCase(uri.getScheme());
            if ((secure || "http".equalsIgnoreCase(uri.getScheme())) && uri.getUserInfo() == null
                    && (uri.getPort() == -1 || uri.getPort() == (secure ? 443 : 80))
                    && host != null && host.matches("(?i)[a-z0-9.-]+[.][a-z]{2,63}")
                    && !host.endsWith(".localhost")) return uri;
        } catch (IllegalArgumentException ignored) {
            // Avoid exposing the supplied URL in errors.
        }
        throw new BusinessException(ErrorCode.WEB_URL);
    }

    public Article read(String url) {
        URI uri = validate(url);
        long deadline = System.nanoTime() + Duration.ofSeconds(25).toNanos();
        try {
            for (int i = 0; i <= 3 && System.nanoTime() < deadline; i++) {
                Page page = client.get().uri(uri).header("Accept", "text/html, application/xhtml+xml")
                        .exchange((request, response) -> {
                            var headers = response.getHeaders();
                            if (response.getStatusCode().is3xxRedirection() && headers.getLocation() != null) {
                                return new Page(validate(request.getURI().resolve(headers.getLocation()).toString()), null);
                            }
                            if (response.getStatusCode().value() == 403 || response.getStatusCode().value() == 401) {
                                throw new BusinessException(ErrorCode.WEB_DENIED);
                            }
                            var type = headers.getContentType();
                            int limit = 2 * 1024 * 1024;
                            if (response.getStatusCode().value() != 200 || type == null
                                    || !Set.of("html", "xhtml+xml").contains(type.getSubtype())
                                    || headers.getContentLength() > limit) throw new IOException();
                            var data = new ByteArrayOutputStream();
                            byte[] buffer = new byte[8192];
                            var stream = response.getBody();
                            for (int n; (n = stream.read(buffer)) != -1;) {
                                if (data.size() + n > limit || System.nanoTime() > deadline) throw new IOException();
                                data.write(buffer, 0, n);
                            }
                            var charset = type.getCharset();
                            return new Page(null, extract(data.toByteArray(), charset == null ? null : charset.name()));
                        });
                if (page.article() != null) return page.article();
                uri = page.next();
            }
        } catch (BusinessException ex) {
            throw ex;
        } catch (Exception ignored) {
            // Do not log URLs or page contents.
        }
        throw new BusinessException(ErrorCode.WEB_FETCH);
    }

    static Article extract(byte[] html, String charset) throws IOException {
        var doc = Jsoup.parse(new ByteArrayInputStream(html), charset, "");
        if (doc.title().contains("请进行安全验证") || doc.title().equalsIgnoreCase("Security Verification")) {
            throw new BusinessException(ErrorCode.WEB_VERIFY);
        }
        doc.select("script,style,nav,footer,aside,form,noscript,iframe,button,[hidden],.ads,.advertisement,.related,.comments,[role=navigation]").remove();
        // A main container can include a long list of recommendations after the article.
        Element root = doc.body();
        for (String selector : List.of("#content_views,#js_content", "#article_content,.post-content,.article-content",
                "article", "main,[role=main]")) {
            var candidate = doc.select(selector).stream().max(Comparator.comparingInt(e -> e.text().length()));
            if (candidate.isPresent() && candidate.get().text().length() >= 60) {
                root = candidate.get();
                break;
            }
        }
        Element heading = doc.selectFirst("h1.title-article,article h1");
        if (heading == null) heading = doc.selectFirst("h1");
        String title = heading == null ? doc.title() : heading.text();
        root.select("header,li:has(> a:only-child)").remove();
        String text = root.text();
        if (text.length() < 60) throw new BusinessException(ErrorCode.WEB_EMPTY);
        if (text.length() > 24000) throw new BusinessException(ErrorCode.WEB_LONG);
        return new Article(title.isBlank() ? "网页朗读" : title.substring(0, title.offsetByCodePoints(0,
                Math.min(100, title.codePointCount(0, title.length())))), text);
    }

    @PreDestroy
    void close() throws IOException {
        transport.close();
    }
}
