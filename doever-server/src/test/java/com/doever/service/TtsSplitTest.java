package com.doever.service;

import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TtsSplitTest {
    @Test
    void mergesPlainSentencesAndKeepsQuestionBoundaries() {
        var parts = List.of("## 主题", "为什么？", "原因一。", "原因二。", "例如。", "结束。");
        var merged = TtsService.merge(parts);
        assertEquals(3, merged.size());
        assertEquals("为什么？", merged.get(1));
        assertEquals(String.join("", parts), String.join("", merged));
        assertEquals(2, TtsService.merge(List.of("字".repeat(120), "下一句。")).size());
        assertEquals(2, TtsService.merge(List.of("第一段。\n", "第二段。")).size());
        var expanded = "字".repeat(599) + "📖再见";
        var chunks = TtsService.splitForProvider(expanded);
        assertEquals(599, chunks.getFirst().length());
        assertEquals(expanded, String.join("", chunks));
    }

    @Test
    void groupsMarkdownQuestionsWithTheirAnswers() {
        var sections = TtsService.groupChapters(java.util.List.of(
                new TtsService.Chapter("面试题", 0, "## 面试题"),
                new TtsService.Chapter("为什么？", 2, "为什么？"),
                new TtsService.Chapter("参考答案", 4, "### 参考答案"),
                new TtsService.Chapter("常见追问", 7, "### 常见追问"),
                new TtsService.Chapter("1. 谁负责？", 9, "**1. 谁负责？**")));
        assertEquals(3, sections.size());
        assertEquals(9.0, sections.getLast().start());
        assertTrue(sections.getFirst().text().contains("为什么？"));
    }

    @Test
    void preservesLongInputAndSurrogatePairs() {
        String text = "问".repeat(179) + "📖" + "Redis 3.14。A、是！B、否？".repeat(90);
        var parts = TtsService.split(text);
        assertEquals(text, String.join("", parts));
        assertTrue(parts.stream().noneMatch(s -> Character.isHighSurrogate(s.charAt(s.length() - 1))));
        assertTrue(parts.stream().allMatch(s -> s.length() <= 181));
        assertEquals(12, TtsService.split("题".repeat(2000)).size());
    }
}
