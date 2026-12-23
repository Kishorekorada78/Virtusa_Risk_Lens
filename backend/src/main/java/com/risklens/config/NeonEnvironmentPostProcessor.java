package com.risklens.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.core.env.StandardEnvironment;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads local .env configuration and translates Neon libpq connection strings
 * (DATABASE_URL pooled for runtime, DATABASE_URL_UNPOOLED direct for Flyway migrations)
 * into Spring Boot JDBC properties when explicit SPRING_DATASOURCE_URL is absent.
 */
public class NeonEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String PROPERTY_SOURCE_NAME = "risklensNeonDotenv";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        if (isTestExecution(environment)) {
            return;
        }

        Map<String, String> dotenv = loadDotenv();
        Map<String, Object> props = new LinkedHashMap<>();

        String explicitSpringUrl = environment.getProperty("SPRING_DATASOURCE_URL");
        String pooledUrl = firstNonBlank(environment.getProperty("DATABASE_URL"), dotenv.get("DATABASE_URL"));
        String directUrl = firstNonBlank(environment.getProperty("DATABASE_URL_UNPOOLED"), dotenv.get("DATABASE_URL_UNPOOLED"));

        if (isBlank(explicitSpringUrl) && !isBlank(pooledUrl)) {
            JdbcParts pooled = parsePostgresUri(pooledUrl);
            if (pooled == null) throw new IllegalStateException("DATABASE_URL is not a valid PostgreSQL connection URI.");
            props.put("spring.datasource.url", pooled.jdbcUrl());
            props.put("spring.datasource.username", pooled.username());
            props.put("spring.datasource.password", pooled.password());
        }

        String explicitFlywayUrl = environment.getProperty("SPRING_FLYWAY_URL");
        // An explicit datasource override must also keep Flyway off the .env database.
        if (isBlank(explicitSpringUrl) && isBlank(explicitFlywayUrl) && !isBlank(directUrl)) {
            JdbcParts direct = parsePostgresUri(directUrl);
            if (direct == null) throw new IllegalStateException("DATABASE_URL_UNPOOLED is not a valid PostgreSQL connection URI.");
            props.put("spring.flyway.url", direct.jdbcUrl());
            props.put("spring.flyway.user", direct.username());
            props.put("spring.flyway.password", direct.password());
        }

        mapIfMissing(environment, dotenv, props, "SERVER_PORT", "server.port");
        mapIfMissing(environment, dotenv, props, "ML_SERVICE_URL", "risklens.ml-service-url");
        mapIfMissing(environment, dotenv, props, "CORS_ALLOWED_ORIGINS", "risklens.cors-allowed-origins");
        mapIfMissing(environment, dotenv, props, "RISKLENS_DEMO_SEED", "risklens.demo-seed.enabled");
        mapIfMissing(environment, dotenv, props, "RISKLENS_DEMO_PASSWORD", "risklens.demo-seed.password");
        mapIfMissing(environment, dotenv, props, "RISKLENS_THRESHOLD_HIGH", "risklens.thresholds.high");
        mapIfMissing(environment, dotenv, props, "RISKLENS_THRESHOLD_MEDIUM", "risklens.thresholds.medium");

        if (!props.isEmpty()) {
            MutablePropertySources sources = environment.getPropertySources();
            MapPropertySource source = new MapPropertySource(PROPERTY_SOURCE_NAME, props);
            if (sources.contains(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME)) {
                sources.addAfter(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME, source);
            } else {
                sources.addFirst(source);
            }
        }
    }

    private static boolean isTestExecution(ConfigurableEnvironment environment) {
        for (String profile : environment.getActiveProfiles()) {
            if ("test".equalsIgnoreCase(profile)) {
                return true;
            }
        }
        String surefire = System.getProperty("surefire.test.class.path");
        String classpath = System.getProperty("java.class.path", "");
        return surefire != null || classpath.contains("surefire") || classpath.contains("junit-platform");
    }

    private static void mapIfMissing(
            ConfigurableEnvironment env,
            Map<String, String> dotenv,
            Map<String, Object> props,
            String envKey,
            String springKey
    ) {
        if (isBlank(env.getProperty(envKey))) {
            String fromFile = dotenv.get(envKey);
            if (!isBlank(fromFile)) {
                props.put(springKey, fromFile);
            }
        }
    }

    private static Map<String, String> loadDotenv() {
        Map<String, String> result = new LinkedHashMap<>();
        Path envPath = null;
        for (Path candidate : List.of(Path.of(".env"), Path.of("..", ".env"))) {
            if (Files.isRegularFile(candidate)) {
                envPath = candidate;
                break;
            }
        }
        if (envPath == null) {
            return result;
        }
        try {
            for (String rawLine : Files.readAllLines(envPath, StandardCharsets.UTF_8)) {
                String line = rawLine.trim();
                if (line.isEmpty() || line.startsWith("#")) {
                    continue;
                }
                if (line.startsWith("export ")) {
                    line = line.substring(7).trim();
                }
                int eq = line.indexOf('=');
                if (eq <= 0) {
                    continue;
                }
                String key = line.substring(0, eq).trim();
                String val = line.substring(eq + 1).trim();
                if ((val.startsWith("\"") && val.endsWith("\"") && val.length() >= 2)
                        || (val.startsWith("'") && val.endsWith("'") && val.length() >= 2)) {
                    val = val.substring(1, val.length() - 1);
                }
                result.put(key, val);
            }
        } catch (IOException ignored) {
            // Fall back to process environment variables if .env cannot be read.
        }
        return result;
    }

    static JdbcParts parsePostgresUri(String rawUri) {
        if (isBlank(rawUri)) {
            return null;
        }
        String trimmed = rawUri.trim();
        if (trimmed.startsWith("jdbc:postgresql://")) {
            return new JdbcParts(trimmed, "", "");
        }
        if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
            return null;
        }
        try {
            URI uri = URI.create(trimmed);
            String host = uri.getHost();
            if (isBlank(host)) {
                return null;
            }
            int port = uri.getPort() > 0 ? uri.getPort() : 5432;
            String path = uri.getPath();
            String dbName = (!isBlank(path) && path.startsWith("/")) ? path.substring(1) : (path == null ? "neondb" : path);

            String user = "";
            String pass = "";
            String userInfo = uri.getRawUserInfo();
            if (!isBlank(userInfo)) {
                int colon = userInfo.indexOf(':');
                if (colon >= 0) {
                    user = decode(userInfo.substring(0, colon));
                    pass = decode(userInfo.substring(colon + 1));
                } else {
                    user = decode(userInfo);
                }
            }

            StringBuilder queryOut = new StringBuilder();
            String rawQuery = uri.getRawQuery();
            boolean hasSslMode = false;
            boolean hasReWriteBatched = false;
            boolean hasConnectTimeout = false;
            boolean hasSocketTimeout = false;
            boolean hasTcpKeepAlive = false;
            if (!isBlank(rawQuery)) {
                for (String pair : rawQuery.split("&")) {
                    if (pair.isBlank()) {
                        continue;
                    }
                    int eq = pair.indexOf('=');
                    String k = eq >= 0 ? pair.substring(0, eq) : pair;
                    String v = eq >= 0 ? pair.substring(eq + 1) : "";
                    // pgjdbc rejects snake_case channel_binding; map to pgjdbc's channelBinding or skip if empty.
                    if ("channel_binding".equalsIgnoreCase(k)) {
                        if (!v.isBlank()) {
                            appendParam(queryOut, "channelBinding=" + v);
                        }
                        continue;
                    }
                    if ("sslmode".equalsIgnoreCase(k)) {
                        hasSslMode = true;
                    } else if ("reWriteBatchedInserts".equalsIgnoreCase(k)) {
                        hasReWriteBatched = true;
                    } else if ("connectTimeout".equalsIgnoreCase(k)) {
                        hasConnectTimeout = true;
                    } else if ("socketTimeout".equalsIgnoreCase(k)) {
                        hasSocketTimeout = true;
                    } else if ("tcpKeepAlive".equalsIgnoreCase(k)) {
                        hasTcpKeepAlive = true;
                    }
                    appendParam(queryOut, pair);
                }
            }
            if (!hasSslMode) {
                appendParam(queryOut, "sslmode=require");
            }
            if (!hasReWriteBatched) {
                appendParam(queryOut, "reWriteBatchedInserts=true");
            }
            if (!hasConnectTimeout) {
                appendParam(queryOut, "connectTimeout=10");
            }
            if (!hasSocketTimeout) {
                appendParam(queryOut, "socketTimeout=30");
            }
            if (!hasTcpKeepAlive) {
                appendParam(queryOut, "tcpKeepAlive=true");
            }

            String jdbcUrl = "jdbc:postgresql://" + host + ":" + port + "/" + dbName
                    + (queryOut.length() > 0 ? "?" + queryOut : "");
            return new JdbcParts(jdbcUrl, user, pass);
        } catch (Exception ex) {
            return null;
        }
    }

    private static void appendParam(StringBuilder sb, String param) {
        if (sb.length() > 0) {
            sb.append('&');
        }
        sb.append(param);
    }

    private static String decode(String s) {
        return URLDecoder.decode(s, StandardCharsets.UTF_8);
    }

    private static String firstNonBlank(String a, String b) {
        return !isBlank(a) ? a : b;
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    record JdbcParts(String jdbcUrl, String username, String password) {
    }
}
