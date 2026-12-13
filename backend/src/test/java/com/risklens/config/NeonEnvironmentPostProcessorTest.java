package com.risklens.config;

import com.risklens.config.NeonEnvironmentPostProcessor.JdbcParts;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class NeonEnvironmentPostProcessorTest {

    @Test
    void parsesNeonPooledAndDirectPostgresUrisIntoJdbcParts() {
        JdbcParts parts = NeonEnvironmentPostProcessor.parsePostgresUri(
                "postgresql://neondb_owner:secret%21pass@ep-demo-pooler.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
        );
        assertNotNull(parts);
        assertEquals(
                "jdbc:postgresql://ep-demo-pooler.us-east-1.aws.neon.tech:5432/neondb?sslmode=require&channelBinding=require&reWriteBatchedInserts=true&connectTimeout=10&socketTimeout=30&tcpKeepAlive=true",
                parts.jdbcUrl()
        );
        assertEquals("neondb_owner", parts.username());
        assertEquals("secret!pass", parts.password());
    }
}
