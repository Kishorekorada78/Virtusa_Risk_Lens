package com.risklens;

import java.security.Security;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class RiskLensApplication {

    public static void main(String[] args) {
        // Avoid caching transient mobile-hotspot/ISP DNS failures across Flyway/Hikari retries.
        Security.setProperty("networkaddress.cache.negative.ttl", "0");
        Security.setProperty("networkaddress.cache.ttl", "300");
        SpringApplication.run(RiskLensApplication.class, args);
    }
}
