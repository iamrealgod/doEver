package com.doever.service;

import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import java.util.stream.StreamSupport;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import static com.doever.common.ErrorCode.*;

@Service
public class AgentAccess {
    private final AgentStore db;
    private final DailyGuest guest;
    private final String password;
    private final Map<String, Instant> sessions = new HashMap<>();

    public AgentAccess(AgentStore db, DailyGuest guest, @Value("${agent.admin-password:}") String password) {
        this.db = db;
        this.guest = guest;
        this.password = password;
    }

    public static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    public synchronized String login(String value) {
        if (password.isBlank() || !MessageDigest.isEqual(digest(value).getBytes(StandardCharsets.UTF_8),
                digest(password).getBytes(StandardCharsets.UTF_8))) throw new BusinessException(AGENT_DENIED);
        sessions.values().removeIf(t -> !t.isAfter(Instant.now()));
        var token = UUID.randomUUID().toString();
        sessions.put(token, Instant.now().plusSeconds(3600));
        return token;
    }

    public synchronized void admin(String token) {
        if (!sessions.getOrDefault(token, Instant.EPOCH).isAfter(Instant.now()))
            throw new BusinessException(AGENT_DENIED);
    }

    public synchronized void logout(String token) {
        sessions.remove(token);
    }

    public String day() {
        return DailyGuest.today();
    }

    public ObjectNode user(String code) {
        if (code.startsWith("G-")) return guest.user(code);
        var user = db.get("", "account", digest(code));
        if (!user.path("enabled").asBoolean()) throw new BusinessException(AGENT_DENIED);
        user.remove("hash");
        return user.put("expired", expired(user));
    }

    private boolean expired(ObjectNode user) {
        String end = user.path("expires").asText("");
        return !end.isBlank() && end.compareTo(day()) < 0;
    }

    public ObjectNode active(String code) {
        var user = user(code);
        if (expired(user)) throw new BusinessException(AGENT_LIMIT);
        return user;
    }

    public ObjectNode usage(String id) {
        return db.get(DailyGuest.quotaId(id), "usage", day());
    }

    public synchronized void track(String code, String key) {
        String owner = DailyGuest.quotaId(active(code).path("id").asText());
        increment(owner, key, false);
    }

    synchronized void chargeGuestTool(String id, String tool) {
        if (id.startsWith("guest-")) increment(DailyGuest.quotaId(id), "guest-" + tool, true);
    }

    private void increment(String owner, String key, boolean limited) {
        String today = day();
        var usage = db.get(owner, "usage", today);
        if (limited && usage.path(key).asInt() >= 20) throw new BusinessException(GUEST_TOOL_LIMIT);
        db.put(owner, "usage", today, usage.put(key, usage.path(key).asInt() + 1).put("date", today));
    }

    public synchronized void charge(String code, String model, String type) {
        checkQuota(code, model, type, true);
    }

    synchronized void checkQuota(String code, String model, String type, boolean charge) {
        var user = active(code);
        String owner = DailyGuest.quotaId(user.path("id").asText());
        String today = day();
        var usage = db.get(owner, "usage", today);
        int n = usage.path(type).asInt();
        if ((n >= user.path(type).asInt() && !user.path("unlimited").asBoolean()) || StreamSupport.stream(user.path("models").spliterator(), false)
                .noneMatch(value -> model.equals(value.asText())))
            throw new BusinessException(AGENT_LIMIT);
        if (!charge) return;
        usage.put(type, n + 1);
        usage.put("by-" + model, usage.path("by-" + model).asInt() + 1);
        db.put(owner, "usage", today, usage.put("date", today));
    }
}
