package com.doever;

import com.zaxxer.hikari.HikariDataSource;
import java.sql.SQLException;
import java.util.UUID;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@TestConfiguration(proxyBeanMethods = false)
public class TestDatabase {
    @Bean(destroyMethod = "close")
    HikariDataSource testDataSource(Environment env) throws SQLException {
        String schema = "test_" + UUID.randomUUID().toString().replace("-", "");
        var pool = new HikariDataSource() {
            @Override
            public void close() {
                try (var db = getConnection(); var sql = db.createStatement()) {
                    sql.execute("DROP SCHEMA " + schema + " CASCADE");
                } catch (SQLException ex) {
                    throw new IllegalStateException(ex);
                } finally {
                    super.close();
                }
            }
        };
        pool.setJdbcUrl(env.getProperty("TEST_DB_URL", "jdbc:postgresql://localhost:5432/app_test"));
        pool.setUsername(env.getProperty("TEST_DB_USER", "app_user"));
        pool.setPassword(env.getProperty("TEST_DB_PASSWORD"));
        pool.setMaximumPoolSize(3);
        pool.setSchema(schema);
        try (var db = pool.getConnection(); var sql = db.createStatement()) {
            sql.execute("CREATE SCHEMA " + schema);
        }
        return pool;
    }
}
