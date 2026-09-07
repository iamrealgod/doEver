package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.annotation.PreDestroy;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AgentStore {
    private final Connection connection;
    private final ObjectMapper json;

    public AgentStore(@Value("${agent.database:${tts.database}}") String path, ObjectMapper json) throws Exception {
        this.json = json;
        if (!path.equals(":memory:")) Files.createDirectories(Path.of(path).toAbsolutePath().getParent());
        connection = DriverManager.getConnection("jdbc:sqlite:" + path);
        try (Statement statement = connection.createStatement()) {
            statement.execute("PRAGMA busy_timeout=5000");
            statement.execute("""
                CREATE TABLE IF NOT EXISTS agent_docs (
                    owner TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL,
                    body TEXT NOT NULL, updated INTEGER NOT NULL,
                    PRIMARY KEY(owner, kind, id))
                """);
            statement.execute("CREATE INDEX IF NOT EXISTS agent_list ON agent_docs(kind,updated DESC)");
        }
    }

    @PreDestroy
    synchronized void close() throws SQLException {
        connection.close();
    }

    public synchronized void put(String owner, String kind, String id, ObjectNode data) {
        try (var query = connection.prepareStatement("INSERT OR REPLACE INTO agent_docs VALUES(?,?,?,?,?)")) {
            query.setString(1, owner);
            query.setString(2, kind);
            query.setString(3, id);
            query.setString(4, data.toString());
            query.setLong(5, System.currentTimeMillis());
            query.executeUpdate();
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.AGENT_DATABASE);
        }
    }

    public synchronized void delete(String owner, String kind, String id) {
        try (var query = connection.prepareStatement("DELETE FROM agent_docs WHERE owner=? AND kind=? AND id=?")) {
            query.setString(1, owner);
            query.setString(2, kind);
            query.setString(3, id);
            query.executeUpdate();
        } catch (SQLException ex) {
            throw new BusinessException(ErrorCode.AGENT_DATABASE);
        }
    }

    public List<ObjectNode> list(String owner, String kind) {
        return read(owner, kind, null);
    }

    public ObjectNode get(String owner, String kind, String id) {
        return read(owner, kind, id).stream().findFirst().orElseGet(json::createObjectNode);
    }

    synchronized List<ObjectNode> pendingWorks(boolean cleanup) {
        String statuses = cleanup ? "('queued','sending','running','ready')" : "('queued','sending','running')";
        return query(null, "work", null, " AND json_extract(body, '$.status') IN " + statuses);
    }

    private synchronized List<ObjectNode> read(String owner, String kind, String id) {
        return query(owner, kind, id, "");
    }

    private List<ObjectNode> query(String owner, String kind, String id, String filter) {
        var items = new ArrayList<ObjectNode>();
        String sql = "SELECT body FROM agent_docs WHERE kind=?"
                + (owner == null ? "" : " AND owner=?") + (id == null ? "" : " AND id=?") + filter + " ORDER BY updated DESC";
        try (var query = connection.prepareStatement(sql)) {
            query.setString(1, kind);
            if (owner != null) query.setString(2, owner);
            if (id != null) query.setString(3, id);
            try (var rows = query.executeQuery()) {
                while (rows.next()) items.add((ObjectNode) json.readTree(rows.getString(1)));
            }
            return items;
        } catch (Exception ex) {
            throw new BusinessException(ErrorCode.AGENT_DATABASE);
        }
    }
}
