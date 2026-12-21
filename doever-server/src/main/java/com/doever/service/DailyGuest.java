package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import static com.doever.common.ErrorCode.AGENT_DENIED;

@Service
public class DailyGuest {
    public record Offer(String code, String expiresAt) {}

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final Pattern SESSION = Pattern.compile("(G-[A-Z0-9]{6})\\.([0-9-]{10})\\.[a-f0-9-]{36}");
    private final SecureRandom random = new SecureRandom();
    private final AgentStore db;
    private final AgentModels models;

    public DailyGuest(AgentStore db, AgentModels models) {
        this.db = db;
        this.models = models;
    }

    static String today() {
        return LocalDate.now(ZoneId.of("Asia/Shanghai")).toString();
    }

    public boolean enabled() {
        return db.get("", "guest", "daily").path("enabled").asBoolean();
    }

    public synchronized void configure(boolean enabled) {
        var settings = db.get("", "guest", "daily").put("enabled", enabled);
        if (enabled && !today().equals(settings.path("expires").asText())) renew(settings, today());
        db.put("", "guest", "daily", settings);
    }

    private void renew(ObjectNode settings, String date) {
        String code;
        do {
            var value = new StringBuilder("G-");
            for (int i = 0; i < 6; i++) value.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            code = value.toString();
        } while (code.equals(settings.path("code").asText()));
        settings.put("id", "guest-" + date).put("expires", date).put("code", code);
    }

    @Scheduled(cron = "0 0 0 * * *", zone = "Asia/Shanghai")
    @EventListener(ApplicationReadyEvent.class)
    public void refresh() {
        current();
    }

    // 启动、零点任务和首次访问共用同一份当日记录，重启或反复开关不重置用量。
    private synchronized ObjectNode current() {
        var settings = db.get("", "guest", "daily");
        if (!settings.path("enabled").asBoolean()) return null;
        String date = today();
        if (!date.equals(settings.path("expires").asText())) {
            renew(settings, date);
            db.put("", "guest", "daily", settings);
        }
        return settings;
    }

    public Offer offer() {
        var day = current();
        return day == null ? null : new Offer(day.path("code").asText(), day.path("expires").asText() + "T23:59:59+08:00");
    }

    public String session(String code) {
        var day = current();
        if (day == null || !day.path("code").asText().equals(code)) throw new BusinessException(AGENT_DENIED);
        return code + "." + day.path("expires").asText() + "." + UUID.randomUUID();
    }

    ObjectNode user(String credential) {
        var match = SESSION.matcher(credential);
        if (!match.matches()) throw new BusinessException(AGENT_DENIED);
        var day = current();
        if (day == null || !match.group(1).equals(day.path("code").asText())
                || !match.group(2).equals(day.path("expires").asText()))
            throw new BusinessException(AGENT_DENIED);
        var user = JsonNodeFactory.instance.objectNode()
                .put("id", day.path("id").asText() + ":" + AgentAccess.digest(credential))
                .put("name", "每日游客").put("enabled", true).put("expired", false).put("expires", match.group(2))
                .put("unlimited", false).put("chat", 20).put("image", 5).put("video", 0);
        var allowed = user.putArray("models");
        models.models().forEach(model -> allowed.add(model.id()));
        return user;
    }

    // 只有额度按天共享，作品、对话和语音任务始终使用完整的会话所有者。
    static String quotaId(String owner) {
        int separator = owner.indexOf(':');
        return separator < 0 ? owner : owner.substring(0, separator);
    }
}
