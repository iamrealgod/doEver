package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import javax.sql.DataSource;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.stereotype.Repository;

@DependsOnDatabaseInitialization
@Repository
class SpeechRepository {
    private static final String ACTIVE = """
            personal AND EXISTS (SELECT 1 FROM agent_docs a WHERE a.owner=''
                    AND (a.kind='account' OR (a.kind='guest' AND a.id='daily'))
                    AND a.body->>'id'=tts_access.id AND a.body->>'enabled'='true'
                    AND coalesce(nullif(a.body->>'expires',''),'9999-12-31') >=
                        to_char(current_timestamp AT TIME ZONE 'Asia/Shanghai','YYYY-MM-DD'))
            """;
    private static final DateTimeFormatter AUDIO_DATE = DateTimeFormatter.ofPattern("uuuu/MM/dd", Locale.ROOT)
            .withZone(ZoneId.of("Asia/Shanghai"));
    private final DataSource dataSource;
    private final ObjectMapper json;

    SpeechRepository(DataSource dataSource, ObjectMapper json) throws SQLException {
        this.dataSource = dataSource;
        this.json = json;
        try (var db = dataSource.getConnection(); var sql = db.createStatement()) {
            sql.executeUpdate("""
                    UPDATE speech SET status='FAILED',error='服务重启中断了合成，请重试'
                    WHERE status IN ('FETCHING','READING','WRITING','PENDING','ANALYZING','SYNTHESIZING')
                    """);
        }
    }

    private void update(String sql, Object... args) {
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement(sql)) {
            for (int i = 0; i < args.length; i++) stmt.setObject(i + 1, args[i]);
            if (stmt.executeUpdate() == 0) throw new BusinessException(ErrorCode.TTS_MISSING);
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    Optional<String> reusable(String owner, String fingerprint) {
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement("""
                SELECT id FROM speech WHERE owner=? AND fingerprint=? AND
                (status IN ('PENDING','ANALYZING','SYNTHESIZING') OR (status='COMPLETED' AND NOT fallback))
                ORDER BY created DESC, insertion_order DESC LIMIT 1
                """)) {
            stmt.setString(1, owner);
            stmt.setString(2, fingerprint);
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

    String audioKey(String id) {
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement("SELECT oss_key FROM speech WHERE id=?")) {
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

    void create(String owner, String id, String title, String text, String voice, String fingerprint, String url) {
        Instant created = Instant.now();
        update("""
                INSERT INTO speech(owner,id,title,source,voice,semantic,status,created,fingerprint,source_url,oss_key)
                VALUES(?,?,?,?,?,false,'PENDING',?,?,?,?)
                """, owner, id, title, text, voice, created.toEpochMilli(), fingerprint, url, newAudioKey(id, created));
    }

    record Budget(long remaining, long perTask) {
        void check(long samples) {
            if (samples > perTask) throw new BusinessException(ErrorCode.TTS_TASK_LENGTH);
            if (samples > remaining) throw new BusinessException(ErrorCode.TTS_MINUTES);
        }
    }

    Budget budget(String owner, boolean includePending) {
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement("""
                SELECT max_uses - used_uses, max_minutes * 1440000::bigint - used_samples,
                       max_minutes_per_task * 1440000::bigint,
                       (SELECT count(*) FROM speech WHERE status NOT IN ('COMPLETED','FAILED')
                            AND split_part(owner,':',1)=tts_access.id)
                FROM tts_access WHERE id=? AND %s
                """.formatted(ACTIVE))) {
            stmt.setString(1, DailyGuest.quotaId(owner));
            try (var row = stmt.executeQuery()) {
                if (!row.next()) throw new BusinessException(ErrorCode.TTS_ACCESS);
                if (row.getLong(1) <= (includePending ? row.getLong(4) : 0)) {
                    throw new BusinessException(ErrorCode.TTS_USES);
                }
                var budget = new Budget(row.getLong(2), row.getLong(3));
                budget.check(1);
                return budget;
            }
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }

    void script(String id, String title, String text) {
        update("UPDATE speech SET title=?,source=? WHERE id=?", title, text, id);
    }

    void progress(String id, String status, int progress, boolean fallback, String error) {
        update("UPDATE speech SET status=?, progress=?, fallback=?, error=? WHERE id=?",
                status, progress, fallback, error, id);
    }

    // Publish and debit in one statement. A changed limit or disabled code invalidates the entire write.
    void complete(String owner, String id, List<TtsService.Chapter> chapters, long samples,
                  List<Integer> waveform) throws JsonProcessingException {
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement("""
                WITH debit AS (
                    UPDATE tts_access SET used_uses=used_uses+1, used_samples=used_samples+?
                    WHERE id=? AND %s AND used_uses < max_uses
                      AND used_samples+? <= max_minutes * 1440000::bigint
                      AND ? <= max_minutes_per_task * 1440000::bigint
                      AND EXISTS (SELECT 1 FROM speech WHERE id=? AND owner=?
                                  AND status='SYNTHESIZING' FOR UPDATE)
                    RETURNING id
                )
                UPDATE speech SET status='COMPLETED',progress=100,chapters=?,duration=?,waveform=?
                FROM debit WHERE speech.id=?
                """.formatted(ACTIVE))) {
            stmt.setLong(1, samples);
            stmt.setString(2, DailyGuest.quotaId(owner));
            stmt.setLong(3, samples);
            stmt.setLong(4, samples);
            stmt.setString(5, id);
            stmt.setString(6, owner);
            stmt.setString(7, json.writeValueAsString(chapters));
            stmt.setDouble(8, samples / 24000.0);
            stmt.setString(9, json.writeValueAsString(waveform));
            stmt.setString(10, id);
            if (stmt.executeUpdate() == 1) return;
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
        budget(owner, false).check(samples);
        throw new BusinessException(ErrorCode.TTS_MISSING);
    }

    void remove(String id) {
        update("DELETE FROM speech WHERE id=? AND status IN ('COMPLETED','FAILED')", id);
    }

    void playback(String owner, String id, double seconds, boolean bookmarked) {
        update("""
                UPDATE speech SET position=LEAST(duration,?),bookmarked=?,played=?
                WHERE owner=? AND id=? AND status='COMPLETED'
                """, seconds, bookmarked, System.currentTimeMillis(), owner, id);
    }

    List<TtsService.State> query(String owner, String id, int offset, boolean resume) {
        String sql = "SELECT * FROM speech WHERE owner=? " + (id != null ? "AND id=? " : "")
                + (resume ? "AND played>0 AND position<duration-1 ORDER BY played DESC LIMIT 1"
                        : "ORDER BY created DESC, insertion_order DESC LIMIT 30 OFFSET ?");
        try (var db = dataSource.getConnection(); var stmt = db.prepareStatement(sql)) {
            stmt.setString(1, owner);
            if (id != null) stmt.setString(2, id);
            if (!resume) stmt.setInt(id == null ? 2 : 3, offset);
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
}
