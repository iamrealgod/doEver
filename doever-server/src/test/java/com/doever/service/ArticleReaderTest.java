package com.doever.service;

import com.doever.exception.BusinessException;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ArticleReaderTest {
    @Test
    void checksTargetsAndResolvedAddresses() throws Exception {
        for (String url : new String[]{"file:///tmp/test", "http://localhost", "https://127.0.0.1/",
                "http://[::1]", "https://user@example.org", "http://example.org:8080"}) {
            assertThrows(BusinessException.class, () -> ArticleReader.validate(url));
        }
        for (String ip : new String[]{"127.0.0.1", "10.0.0.1", "169.254.169.254", "100.100.100.200",
                "192.168.0.1", "172.16.0.1", "::1", "0.0.0.0"}) {
            assertFalse(ArticleReader.publicAddress(InetAddress.getByName(ip)));
        }
        assertTrue(ArticleReader.publicAddress(InetAddress.getByName("93.184.216.34")));
    }

    @Test
    void ignoresRecommendationsOutsideTheArticle() throws Exception {
        String body = "volatile 关键字提供可见性。".repeat(10);
        String page = "<main><h1 class='title-article'>Java</h1><article><div id='content_views'>"
                + body + "</div></article><div>" + "其他文章".repeat(7000) + "</div></main>";
        assertEquals(body, ArticleReader.extract(page.getBytes(StandardCharsets.UTF_8), "UTF-8").text());
    }

    @Test
    void rejectsCsdnVerificationEvenWithLongBody() {
        String html = "<title>请进行安全验证(Security Verification)</title>" + "验证提示".repeat(30);
        var failure = assertThrows(BusinessException.class,
                () -> ArticleReader.extract(html.getBytes(StandardCharsets.UTF_8), "UTF-8"));
        assertEquals(12013, failure.error.code);
    }

    @Test
    void extractsArticleAndRejectsEmptyOrOversizedPages() throws Exception {
        String body = "今天我们讨论如何整理学习笔记。".repeat(10);
        String html = "<nav>导航</nav><h1>学习</h1><article><p>" + body
                + "</p><script>alert(1)</script><aside>广告</aside></article><footer>推荐</footer>";
        var article = ArticleReader.extract(html.getBytes(StandardCharsets.UTF_8), "UTF-8");
        assertEquals("学习", article.title());
        assertEquals(body, article.text());
        for (String invalid : new String[]{"<script>load()</script>", "a".repeat(24001)}) {
            assertThrows(BusinessException.class, () -> ArticleReader.extract(invalid.getBytes(), null));
        }
    }
}
