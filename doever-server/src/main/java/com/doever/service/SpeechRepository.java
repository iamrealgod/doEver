package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.*;
import java.sql.*;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;

@Repository
class SpeechRepository {
    private static final DateTimeFormatter AUDIO_DATE = DateTimeFormatter.ofPattern("uuuu/MM/dd", Locale.ROOT)
            .withZone(ZoneId.of("Asia/Shanghai"));
    private final Connection db;
    private final ObjectMapper json;

    SpeechRepository(@Value("${tts.database}") String database, ObjectMapper json) throws SQLException, IOException {
        this.json = json;
        if (!database.equals(":memory:")) Files.createDirectories(Path.of(database).toAbsolutePath().getParent());
        db = DriverManager.getConnection("jdbc:sqlite:" + database);
        try (var sql = db.createStatement()) {
            sql.execute("PRAGMA busy_timeout=5000");
            sql.execute("PRAGMA journal_mode=WAL");
            sql.execute("""
                    CREATE TABLE IF NOT EXISTS speech (
                      id TEXT PRIMARY KEY, title TEXT NOT NULL, source TEXT NOT NULL, voice TEXT NOT NULL,
                      semantic INTEGER NOT NULL, status TEXT NOT NULL, progress INTEGER DEFAULT 0,
                      fallback INTEGER DEFAULT 0, error TEXT, chapters TEXT DEFAULT '[]', duration REAL DEFAULT 0,
                      position REAL DEFAULT 0, bookmarked INTEGER DEFAULT 0, played INTEGER DEFAULT 0,
                      created INTEGER NOT NULL)
                    """);
            try (var columns = db.getMetaData().getColumns(null, null, "speech", "waveform")) {
                if (!columns.next()) sql.execute("ALTER TABLE speech ADD COLUMN waveform TEXT DEFAULT '[]'");
            }
            try (var columns = db.getMetaData().getColumns(null, null, "speech", "fingerprint")) {
                if (!columns.next()) sql.execute("ALTER TABLE speech ADD COLUMN fingerprint TEXT");
            }
            try (var columns = db.getMetaData().getColumns(null, null, "speech", "source_url")) {
                if (!columns.next()) sql.execute("ALTER TABLE speech ADD COLUMN source_url TEXT");
            }
            try (var columns = db.getMetaData().getColumns(null, null, "speech", "oss_key")) {
                if (!columns.next()) sql.execute("ALTER TABLE speech ADD COLUMN oss_key TEXT");
            }
            sql.execute("CREATE INDEX IF NOT EXISTS speech_fingerprint ON speech(fingerprint)");
            sql.executeUpdate("""
                    UPDATE speech SET status='FAILED',error='服务重启中断了合成，请重试'
                    WHERE status IN ('FETCHING','READING','WRITING','PENDING','ANALYZING','SYNTHESIZING')
                    """);
        }
    }

    private synchronized void update(String sql, Object... args) {
        try (var stmt = db.prepareStatement(sql)) {
            for (int i = 0; i < args.length; i++) stmt.setObject(i + 1, args[i]);
            if (stmt.executeUpdate() == 0) throw new BusinessException(ErrorCode.TTS_MISSING);
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    synchronized Optional<String> reusable(String fingerprint) {
        try (var stmt = db.prepareStatement("""
                SELECT id FROM speech WHERE fingerprint=? AND
                (status IN ('PENDING','ANALYZING','SYNTHESIZING') OR (status='COMPLETED' AND fallback=0))
                ORDER BY created DESC, rowid DESC LIMIT 1
                """)) {
            stmt.setString(1, fingerprint);
            try (var row = stmt.executeQuery()) {
                return row.next() ? Optional.of(row.getString(1)) : Optional.empty();
            }
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    void touch(String id) {
        update("UPDATE speech SET created=? WHERE id=?", System.currentTimeMillis(), id);
    }

    static String newAudioKey(String id, Instant created) {
        return "tts/" + AUDIO_DATE.format(created) + "/" + id + ".mp3";
    }

    synchronized String audioKey(String id) {
        try (var stmt = db.prepareStatement("SELECT oss_key FROM speech WHERE id=?")) {
            stmt.setString(1, id);
            try (var row = stmt.executeQuery()) {
                if (!row.next()) throw new BusinessException(ErrorCode.TTS_MISSING);
                String key = row.getString(1);
                return key == null ? "tts/" + id + ".mp3" : key;
            }
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    void create(String id, String title, String text, String voice, boolean semantic, String fingerprint) {
        Instant created = Instant.now();
        update("""
                INSERT INTO speech(id,title,source,voice,semantic,status,created,fingerprint,oss_key)
                VALUES(?,?,?,?,?,'PENDING',?,?,?)
                """, id, title, text, voice, semantic, created.toEpochMilli(), fingerprint, newAudioKey(id, created));
    }

    void createWeb(String id, String url, String voice, boolean semantic) {
        Instant created = Instant.now();
        update("""
                INSERT INTO speech(id,title,source,voice,semantic,status,created,source_url,oss_key)
                VALUES(?,'网页朗读','',?,?,'PENDING',?,?,?)
                """, id, voice, semantic, created.toEpochMilli(), url, newAudioKey(id, created));
    }

    void script(String id, String title, String text) {
        update("UPDATE speech SET title=?,source=? WHERE id=?", title, text, id);
    }

    void progress(String id, String status, int progress, boolean fallback, String error) {
        update("UPDATE speech SET status=?, progress=?, fallback=?, error=? WHERE id=?",
                status, progress, fallback, error, id);
    }

    void complete(String id, List<TtsService.Chapter> chapters, double duration, List<Integer> waveform) throws JsonProcessingException {
        update("UPDATE speech SET status='COMPLETED',progress=100,chapters=?,duration=?,waveform=? WHERE id=?",
                json.writeValueAsString(chapters), duration, json.writeValueAsString(waveform), id);
    }

    void remove(String id) {
        update("DELETE FROM speech WHERE id=? AND status IN ('COMPLETED','FAILED')", id);
    }

    void playback(String id, double seconds, boolean bookmarked) {
        update("""
                UPDATE speech SET position=min(duration,?),bookmarked=?,played=?
                WHERE id=? AND status='COMPLETED'
                """, seconds, bookmarked, System.currentTimeMillis(), id);
    }

    synchronized List<TtsService.State> query(String id, int offset, boolean resume) {
        String sql = "SELECT * FROM speech " + (id != null ? "WHERE id=? " : "")
                + (resume ? "WHERE played>0 AND position<duration-1 ORDER BY played DESC LIMIT 1"
                        : "ORDER BY created DESC, rowid DESC LIMIT 30 OFFSET ?");
        try (var stmt = db.prepareStatement(sql)) {
            if (id != null) stmt.setString(1, id);
            if (!resume) stmt.setInt(id == null ? 1 : 2, offset);
            List<TtsService.State> results = new ArrayList<>();
            try (var row = stmt.executeQuery()) {
                while (row.next()) {
                    results.add(new TtsService.State(row.getString("id"), row.getString("status"),
                            row.getInt("progress"), row.getBoolean("fallback"), null, row.getString("error"),
                            row.getString("title"), row.getString("source"), row.getString("voice"),
                            row.getBoolean("semantic"), row.getDouble("duration"), row.getDouble("position"),
                            row.getBoolean("bookmarked"), List.of(json.readValue(row.getString("waveform"),
                            Integer[].class)), List.of(json.readValue(row.getString("chapters"),
                            TtsService.Chapter[].class)), row.getString("source_url")));
                }
            }
            return results;
        } catch (SQLException | JsonProcessingException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    @PreDestroy
    synchronized void close() throws SQLException {
        db.close();
    }
}
