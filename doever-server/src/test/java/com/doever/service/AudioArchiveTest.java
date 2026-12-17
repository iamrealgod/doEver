package com.doever.service;

import com.aliyun.oss.OSS;
import com.aliyun.oss.model.GetObjectRequest;
import com.aliyun.oss.model.ObjectMetadata;
import com.doever.TestAccounts;
import com.doever.TestDatabase;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
@DirtiesContext
@ActiveProfiles("test")
@Import({TestDatabase.class, TestAccounts.class})
class AudioArchiveTest {
    @Autowired
    DataSource dataSource;

    @TempDir Path temp;

    @Test
    void shanghaiDayBoundary() {
        assertEquals("tts/2026/12/31/a.mp3",
                SpeechRepository.newAudioKey("a", Instant.parse("2026-12-31T15:59:59Z")));
        assertEquals("tts/2027/01/01/a.mp3",
                SpeechRepository.newAudioKey("a", Instant.parse("2026-12-31T16:00:00Z")));
    }

    @Test
    void restartAndReusePreserveBothLayouts() throws Exception {
        var json = new ObjectMapper();
        var initial = new SpeechRepository(dataSource, json);
        initial.create(TestAccounts.OWNER, "old", "旧", "旧", "male_calm", "old", null);
        initial.progress("old", "SYNTHESIZING", 0, false, null);
        initial.complete(TestAccounts.OWNER, "old", List.of(), 120000, List.of());
        try (var db = dataSource.getConnection(); var sql = db.createStatement()) {
            sql.execute("UPDATE speech SET oss_key=NULL WHERE id='old'");
        }

        var upgraded = new SpeechRepository(dataSource, json);
        assertEquals("tts/old.mp3", upgraded.audioKey("old"));
        upgraded.create(TestAccounts.OWNER, "web", "网页朗读", "", "male_calm", null, "https://example.org");
        String webKey = upgraded.audioKey("web");
        assertTrue(webKey.matches("tts/[0-9]{4}/[0-9]{2}/[0-9]{2}/web.mp3"));
        upgraded.progress("web", "SYNTHESIZING", 0, false, null);
        upgraded.complete(TestAccounts.OWNER, "web", List.of(), 120000, List.of());

        var repo = new SpeechRepository(dataSource, json);
        var oss = mock(OSS.class);
        var store = new AudioStore("bucket", "cn-hangzhou", "", "", false);
        ReflectionTestUtils.setField(store, "client", oss);
        var service = new TtsService(null, null, repo, store, json, mock(DashScopeClient.class), "");
        try {
            assertEquals(webKey, repo.audioKey("web"));
            String fingerprint = ReflectionTestUtils.invokeMethod(service, "fingerprint",
                    "新", "Ethan", Map.of());
            repo.create(TestAccounts.OWNER, "new", "新", "新", "male_calm", fingerprint, null);
            assertTrue(repo.audioKey("new").matches("tts/[0-9]{4}/[0-9]{2}/[0-9]{2}/new.mp3"));
            repo.progress("new", "SYNTHESIZING", 0, false, null);
            repo.complete(TestAccounts.OWNER, "new", List.of(), 120000, List.of());
            String key = "tts/2020/01/02/new.mp3";
            try (var db = dataSource.getConnection(); var sql = db.createStatement()) {
                sql.executeUpdate("UPDATE speech SET oss_key='tts/2020/01/02/new.mp3', created=0 WHERE id='new'");
            }
            Path mp3 = Files.writeString(temp.resolve("new.mp3"), "audio");
            store.upload(mp3, repo.audioKey("new"));
            verify(oss).putObject(eq("bucket"), eq(key), eq(mp3.toFile()), any(ObjectMetadata.class));
            when(oss.doesObjectExist("bucket", key)).thenReturn(true);
            assertEquals("new", service.submit(TestAccounts.OWNER, "新", "male_calm", Map.of()).id());
            verify(oss).doesObjectExist("bucket", key);
            assertEquals(key, repo.audioKey("new"));

            when(oss.getObject(any(GetObjectRequest.class), any(File.class))).thenAnswer(call -> {
                var request = call.getArgument(0, GetObjectRequest.class);
                Files.writeString(call.getArgument(1, File.class).toPath(), request.getKey());
                return new ObjectMetadata();
            });
            for (String id : List.of("new", "old")) {
                String token = service.status(TestAccounts.OWNER, id).audioUrl().substring("/tts/audio/".length());
                String expected = id.equals("old") ? "tts/old.mp3" : key;
                assertEquals(expected, Files.readString(service.audio(token).getFile().toPath()));
                service.remove(TestAccounts.OWNER, id);
                verify(oss).deleteObject("bucket", expected);
            }
            verify(oss, times(2)).deleteObject(anyString(), anyString());
            assertEquals(webKey, repo.audioKey("web"));
        } finally {
            service.close();
        }
    }
}
