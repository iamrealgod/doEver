package com.doever;

import com.doever.service.AgentAccess;
import com.doever.service.AgentStore;
import com.doever.service.TtsAccess;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import java.util.UUID;
import org.springframework.boot.test.context.TestComponent;

@TestComponent
public class TestAccounts {
    public static final String OWNER = "09145dec-438e-4f56-a3c0-f2a94708a8f7";
    private final AgentStore db;
    private final TtsAccess access;

    public TestAccounts(AgentStore db, TtsAccess access) {
        this.db = db;
        this.access = access;
        add("test-code", OWNER, "个人测试");
        access.require("test-code");
    }

    public String create(String name, int uses, int minutes, int perTask) {
        String code = UUID.randomUUID().toString();
        add(code, UUID.randomUUID().toString(), name);
        access.save(access.require(code), uses, minutes, perTask);
        return code;
    }

    private void add(String code, String id, String name) {
        String hash = AgentAccess.digest(code);
        db.put("", "account", hash, JsonNodeFactory.instance.objectNode()
                .put("id", id).put("name", name).put("hash", hash).put("enabled", true));
    }

    public void change(String code, boolean enabled, String expires) {
        String hash = AgentAccess.digest(code);
        db.put("", "account", hash, db.get("", "account", hash).put("enabled", enabled).put("expires", expires));
    }
}
