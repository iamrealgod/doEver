package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
@DependsOnDatabaseInitialization
public class TtsAccess {
    public record Quota(int maxUses, int usedUses, int maxMinutes, double usedSeconds, int maxMinutesPerTask) {}
    public record Account(String id, String name, boolean enabled, Quota quota) {}

    private final JdbcTemplate db;
    private final byte[] legacy;

    public TtsAccess(JdbcTemplate db, @Value("${tts.access-code:}") String secret) {
        this.db = db;
        legacy = secret.isBlank() ? null : secret.getBytes(StandardCharsets.UTF_8);
        // Rotating the configured secret retains its existing history, usage and enabled flag.
        if (legacy != null) {
            db.update("INSERT INTO tts_access(id,name) VALUES('legacy','服务端配置码') ON CONFLICT (id) DO NOTHING");
        }
    }

    public String require(String code) {
        if (code == null || code.isBlank()) throw new BusinessException(ErrorCode.TTS_ACCESS);
        boolean configured = legacy != null && MessageDigest.isEqual(legacy, code.getBytes(StandardCharsets.UTF_8));
        return query(() -> db.queryForList(configured
                ? "SELECT id FROM tts_access WHERE enabled AND id=?"
                : "SELECT id FROM tts_access WHERE enabled AND code_hash=?",
                String.class, configured ? "legacy" : AgentAccess.digest(code))).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.TTS_ACCESS));
    }

    private static Quota readQuota(ResultSet row) throws SQLException {
        return new Quota(row.getInt("max_uses"), row.getInt("used_uses"), row.getInt("max_minutes"),
                row.getLong("used_samples") / 24000.0, row.getInt("max_minutes_per_task"));
    }

    public Quota quota(String owner) {
        return query(() -> db.query("""
                SELECT max_uses,used_uses,max_minutes,used_samples,max_minutes_per_task
                FROM tts_access WHERE id=? AND enabled
                """, (row, i) -> readQuota(row), owner)).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.TTS_ACCESS));
    }

    public List<Account> accounts() {
        return query(() -> db.query("""
                SELECT id,name,enabled,max_uses,used_uses,max_minutes,used_samples,max_minutes_per_task
                FROM tts_access WHERE id<>'legacy' OR ? ORDER BY created DESC,id
                """, (row, i) -> new Account(row.getString("id"), row.getString("name"),
                row.getBoolean("enabled"), readQuota(row)), legacy != null));
    }

    public String save(String id, String name, boolean enabled, int uses, int minutes, int perTask) {
        if (id.isEmpty()) {
            String code = "tts-" + UUID.randomUUID();
            query(() -> db.update("""
                    INSERT INTO tts_access(id,code_hash,name,enabled,max_uses,max_minutes,max_minutes_per_task)
                    VALUES(?,?,?,?,?,?,?)
                    """, UUID.randomUUID().toString(), AgentAccess.digest(code), name.strip(), enabled, uses, minutes, perTask));
            return code;
        }
        int changed = query(() -> db.update("""
                UPDATE tts_access SET name=?,enabled=?,max_uses=?,max_minutes=?,max_minutes_per_task=?
                WHERE id=? AND (id<>'legacy' OR ?)
                """, name.strip(), enabled, uses, minutes, perTask, id, legacy != null));
        if (changed == 0) throw new BusinessException(ErrorCode.INVALID_INPUT);
        return null;
    }

    private static <T> T query(Supplier<T> operation) {
        try {
            return operation.get();
        } catch (DataAccessException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }
}
