package com.doever.service;

import com.doever.common.ErrorCode;
import com.doever.exception.BusinessException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.sql.SQLException;
import java.util.*;
import javax.sql.DataSource;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.stereotype.Component;

@DependsOnDatabaseInitialization
@Component
public class AgentStore {
    private final DataSource dataSource;
    private final ObjectMapper json;

    public AgentStore(DataSource dataSource, ObjectMapper json) {
        this.dataSource = dataSource;
        this.json = json;
    }

    public void put(String owner, String kind, String id, ObjectNode data) {
        try (var connection = dataSource.getConnection();
                var query = connection.prepareStatement("""
                    INSERT INTO agent_docs(owner,kind,id,body,updated) VALUES(?,?,?,?::jsonb,?)
                    ON CONFLICT (owner,kind,id) DO UPDATE SET body=EXCLUDED.body, updated=EXCLUDED.updated
                    """)) {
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

    public void delete(String owner, String kind, String id) {
        try (var connection = dataSource.getConnection();
                var query = connection.prepareStatement("DELETE FROM agent_docs WHERE owner=? AND kind=? AND id=?")) {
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

    List<ObjectNode> pendingWorks(boolean cleanup) {
        String statuses = cleanup ? "('queued','sending','running','ready')" : "('queued','sending','running')";
        String failures = cleanup ? " OR (body->>'status'='failed' AND body->>'reference' IS NOT NULL)" : "";
        return query(null, "work", null, " AND (body->>'status' IN " + statuses + failures + ")");
    }

    private List<ObjectNode> read(String owner, String kind, String id) {
        return query(owner, kind, id, "");
    }

    private List<ObjectNode> query(String owner, String kind, String id, String filter) {
        var items = new ArrayList<ObjectNode>();
        String sql = "SELECT body FROM agent_docs WHERE kind=?"
                + (owner == null ? "" : " AND owner=?") + (id == null ? "" : " AND id=?") + filter + " ORDER BY updated DESC";
        try (var connection = dataSource.getConnection();
                var query = connection.prepareStatement(sql)) {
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
