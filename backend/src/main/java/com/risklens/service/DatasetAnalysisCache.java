package com.risklens.service;

import com.risklens.ml.MlServiceClient.MlMappingSuggestResponse;
import com.risklens.ml.MlServiceClient.MlValidateResponse;
import jakarta.annotation.PreDestroy;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** Short-lived, user-scoped reuse of preview results for the exact same file. */
@Component
public class DatasetAnalysisCache {
    private static final int MAX_ENTRIES = 8;
    private static final int MAX_ISSUES = 10_000;
    private static final long TTL_NANOS = Duration.ofMinutes(5).toNanos();
    private final LinkedHashMap<Key, Entry> entries = new LinkedHashMap<>();
    private final ScheduledExecutorService cleaner = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread thread = new Thread(r, "dataset-preview-cache-cleaner");
        thread.setDaemon(true);
        return thread;
    });

    public DatasetAnalysisCache() {
        cleaner.scheduleAtFixedRate(this::purge, 1, 1, TimeUnit.MINUTES);
    }

    public record Key(UUID userId, String digest) {}
    public record Analysis(MlMappingSuggestResponse suggestions, MlValidateResponse validation) {}
    private record Entry(Analysis analysis, long createdAt) {}

    public Key key(UUID userId, MultipartFile file) {
        try (InputStream input = file.getInputStream()) {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
            return new Key(userId, HexFormat.of().formatHex(digest.digest()));
        } catch (IOException | NoSuchAlgorithmException ex) {
            // A cache miss can always fall back to normal validation.
            return null;
        }
    }

    public synchronized Analysis get(Key key) {
        Entry entry = entries.get(key);
        if (entry == null) return null;
        if (System.nanoTime() - entry.createdAt() >= TTL_NANOS) {
            entries.remove(key);
            return null;
        }
        return entry.analysis();
    }

    public synchronized void put(Key key, Analysis analysis) {
        if (key == null || analysis.validation().issues().size() > MAX_ISSUES) return;
        entries.remove(key);
        if (entries.size() >= MAX_ENTRIES) entries.remove(entries.keySet().iterator().next());
        entries.put(key, new Entry(analysis, System.nanoTime()));
    }

    public synchronized void remove(Key key) { entries.remove(key); }

    private synchronized void purge() {
        long now = System.nanoTime();
        entries.values().removeIf(entry -> now - entry.createdAt() >= TTL_NANOS);
    }

    @PreDestroy
    public void close() {
        cleaner.shutdownNow();
        synchronized (this) { entries.clear(); }
    }
}
