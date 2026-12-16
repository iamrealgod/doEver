package com.doever.service;

import com.doever.TestDatabase;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = "tts.access-code=repo-test")
@DirtiesContext
@ActiveProfiles("test")
@Import(TestDatabase.class)
class SpeechRepositoryTest {
    @Autowired
    DataSource dataSource;

    @Test
    void survivesRestartAndReportsInterruptedTasks() throws Exception {
        var json = new ObjectMapper();
        var db = new SpeechRepository(dataSource, json);
        db.create("legacy", "a", "并发", "任务执行", "male_calm", "key-a", null);
        db.progress("a", "SYNTHESIZING", 0, false, null);
        db.complete("legacy", "a", List.of(new TtsService.Chapter("开头", 0, "任务执行")), 300000, List.of(15, 20));
        db.playback("legacy", "a", 4.5, true);
        db.create("legacy", "web", "网页朗读", "", "male_calm", null, "https://example.org");
        db.progress("web", "WRITING", 0, false, null);
        db.create("legacy", "b", "中断", "原文", "male_calm", "key-b", null);
        db.progress("b", "SYNTHESIZING", 35, false, null);
        var reopened = new SpeechRepository(dataSource, json);
        assertEquals("FAILED", reopened.query("legacy", "web", 0, false).getFirst().status());
        assertEquals("a", reopened.reusable("legacy", "key-a").orElseThrow());
        assertTrue(reopened.reusable("legacy", "key-b").isEmpty());
        var resumed = reopened.query("legacy", null, 0, true).getFirst();
        assertEquals("a", resumed.id());
        assertEquals(4.5, resumed.position());
        assertTrue(resumed.bookmarked());
        assertEquals(List.of(15, 20), resumed.waveform());
        assertEquals("任务执行", resumed.chapters().getFirst().text());
        assertEquals("FAILED", reopened.query("legacy", "b", 0, false).getFirst().status());
        reopened.playback("legacy", "a", 15, false);
        assertTrue(reopened.query("legacy", null, 0, true).isEmpty());
        assertEquals(12.5, reopened.query("legacy", "a", 0, false).getFirst().position());
    }

    @Test
    void literalPronunciationUsesLongestWordAndAvoidsRecursiveSubstitution() {
        var terms = Map.of("Future", "将来", "FutureTask", "Future Task", "a.b", "$1");
        assertEquals("Future Task $1 将来", TtsService.pronounce("**FutureTask** a.b Future", terms));
    }
}
