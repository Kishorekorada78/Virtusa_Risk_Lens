package com.risklens.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "risklens")
public class RiskLensProperties {

    private String mlServiceUrl = "http://localhost:8000";
    private List<String> corsAllowedOrigins = List.of("http://localhost:5173");
    private Thresholds thresholds = new Thresholds();
    private DemoSeed demoSeed = new DemoSeed();

    public String getMlServiceUrl() {
        return mlServiceUrl;
    }

    public void setMlServiceUrl(String mlServiceUrl) {
        this.mlServiceUrl = mlServiceUrl;
    }

    public List<String> getCorsAllowedOrigins() {
        return corsAllowedOrigins;
    }

    public void setCorsAllowedOrigins(List<String> corsAllowedOrigins) {
        this.corsAllowedOrigins = corsAllowedOrigins;
    }

    public Thresholds getThresholds() {
        return thresholds;
    }

    public void setThresholds(Thresholds thresholds) {
        this.thresholds = thresholds;
    }

    public DemoSeed getDemoSeed() {
        return demoSeed;
    }

    public void setDemoSeed(DemoSeed demoSeed) {
        this.demoSeed = demoSeed;
    }

    public static class Thresholds {
        private int high = 65;
        private int medium = 40;

        public int getHigh() {
            return high;
        }

        public void setHigh(int high) {
            this.high = high;
        }

        public int getMedium() {
            return medium;
        }

        public void setMedium(int medium) {
            this.medium = medium;
        }
    }

    public static class DemoSeed {
        private boolean enabled = false;
        private String password = "RiskLensDemo!2026";

        public boolean isEnabled() {
            return enabled;
        }

        public void setEnabled(boolean enabled) {
            this.enabled = enabled;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }
}
