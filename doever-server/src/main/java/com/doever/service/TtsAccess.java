package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.function.Supplier;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TtsAccess {
    public record Quota(int maxUses, int usedUses, int maxMinutes, double usedSeconds, int maxMinutesPerTask) {}
    public record Account(String id, String name, Quota quota, boolean canLink) {}
    public record Legacy(String id, String name, Quota quota) {}
    public record Accounts(List<Account> accounts, List<Legacy> legacy) {}

    private static final String EMPTY = """
            t.linked_from IS NULL AND t.used_uses=0 AND t.used_samples=0
            AND t.max_uses=20 AND t.max_minutes=60 AND t.max_minutes_per_task=10
            AND NOT EXISTS (SELECT 1 FROM speech WHERE owner=t.id)
            """;
    private final JdbcTemplate db;
    private final AgentAccess agent;

    public TtsAccess(JdbcTemplate db, AgentAccess agent) {
        this.db = db;
        this.agent = agent;
    }

    public String require(String code) {
        if (code == null || code.isBlank()) throw new BusinessException(ErrorCode.TTS_ACCESS);
        try {
            String id = agent.active(code).path("id").asText();
            if (id.startsWith("guest-")) {
                query(() -> db.update("""
                        INSERT INTO tts_access(id,name,personal,max_uses,max_minutes,max_minutes_per_task)
                        VALUES (?,'每日游客',true,5,10,1) ON CONFLICT (id) DO NOTHING
                        """, DailyGuest.quotaId(id)));
            } else {
                ensure(id);
            }
            return id;
        } catch (BusinessException ex) {
            if (ex.error == ErrorCode.AGENT_DENIED || ex.error == ErrorCode.AGENT_LIMIT)
                throw new BusinessException(ErrorCode.TTS_ACCESS);
            throw ex;
        }
    }

    public void requireTool(String code, String tool) {
        agent.chargeGuestTool(require(code), tool);
    }

    private void ensure(String id) {
        query(() -> db.update("""
                INSERT INTO tts_access(id,name,personal)
                SELECT body->>'id',body->>'name',true FROM agent_docs
                WHERE owner='' AND kind='account' AND body->>'id'=? ON CONFLICT (id) DO NOTHING
                """, id));
        if (!query(() -> db.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM tts_access WHERE id=? AND personal)", Boolean.class, id))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
    }

    private static Quota readQuota(ResultSet row) throws SQLException {
        if (row.getString("id") == null) return new Quota(20, 0, 60, 0, 10);
        return new Quota(row.getInt("max_uses"), row.getInt("used_uses"), row.getInt("max_minutes"),
                row.getLong("used_samples") / 24000.0, row.getInt("max_minutes_per_task"));
    }

    public Quota quota(String owner) {
        return query(() -> db.query("SELECT * FROM tts_access WHERE id=? AND personal",
                (row, i) -> readQuota(row), DailyGuest.quotaId(owner))).stream().findFirst()
                .orElseThrow(() -> new BusinessException(ErrorCode.TTS_ACCESS));
    }

    public Accounts accounts() {
        var accounts = query(() -> db.query("""
                SELECT a.body->>'id' AS account_id,a.body->>'name' AS account_name,t.*,
                    t.id IS NULL OR (t.personal AND (%s)) AS can_link
                FROM agent_docs a LEFT JOIN tts_access t ON t.id=a.body->>'id'
                WHERE a.owner='' AND a.kind='account' ORDER BY a.updated DESC
                """.formatted(EMPTY), (row, i) -> new Account(row.getString("account_id"), row.getString("account_name"),
                readQuota(row), row.getBoolean("can_link"))));
        var legacy = query(() -> db.query("""
                SELECT id,name,max_uses,used_uses,max_minutes,used_samples,max_minutes_per_task
                FROM tts_access old WHERE NOT personal AND NOT enabled
                AND NOT EXISTS (SELECT 1 FROM tts_access WHERE linked_from=old.id) ORDER BY created DESC,id
                """, (row, i) -> new Legacy(row.getString("id"), row.getString("name"), readQuota(row))));
        return new Accounts(accounts, legacy);
    }

    public void save(String id, int uses, int minutes, int perTask) {
        ensure(id);
        query(() -> db.update("""
                UPDATE tts_access SET max_uses=?,max_minutes=?,max_minutes_per_task=? WHERE id=? AND personal
                """, uses, minutes, perTask, id));
    }

    @Transactional
    public void link(String id, String legacyId) {
        ensure(id);
        // 同一目标的修改由行锁串行化，源账号的唯一约束防止不同目标同时领取。
        int changed = query(() -> db.update("""
                UPDATE tts_access t SET linked_from=old.id,max_uses=old.max_uses,used_uses=old.used_uses,
                    max_minutes=old.max_minutes,used_samples=old.used_samples,max_minutes_per_task=old.max_minutes_per_task
                FROM tts_access old
                WHERE t.id=? AND t.personal AND old.id=? AND NOT old.personal AND NOT old.enabled AND (%s)
                """.formatted(EMPTY), id, legacyId));
        if (changed != 1) throw new BusinessException(ErrorCode.TTS_LINK);
        query(() -> db.update("UPDATE speech SET owner=? WHERE owner=?", id, legacyId));
    }

    private static <T> T query(Supplier<T> operation) {
        try {
            return operation.get();
        } catch (DuplicateKeyException ex) {
            throw new BusinessException(ErrorCode.TTS_LINK);
        } catch (DataAccessException ex) {
            throw new BusinessException(ErrorCode.TTS_DATABASE);
        }
    }
}
