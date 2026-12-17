package com.risklens.service;

import com.risklens.ml.MlServiceClient.MlMappingSuggestResponse;
import com.risklens.ml.MlServiceClient.MlQualityMetrics;
import com.risklens.ml.MlServiceClient.MlValidateResponse;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class DatasetAnalysisCacheTest {
    @Test
    void reusesOnlyIdenticalContentForTheSameUser() {
        DatasetAnalysisCache cache = new DatasetAnalysisCache();
        try {
            UUID user = UUID.randomUUID();
            var file = new MockMultipartFile("file", "sample.csv", "text/csv", "a\n1".getBytes());
            var key = cache.key(user, file);
            var analysis = new DatasetAnalysisCache.Analysis(
                    new MlMappingSuggestResponse(List.of(), List.of(), List.of()),
                    new MlValidateResponse(true, List.of(), new MlQualityMetrics(1, 1, 1, 0, 0, 0, 0, List.of("a")),
                            List.of(), List.of(), List.of()));
            cache.put(key, analysis);
            assertSame(analysis, cache.get(cache.key(user, file)));
            assertNull(cache.get(cache.key(UUID.randomUUID(), file)));
            assertNull(cache.get(cache.key(user, new MockMultipartFile("file", "a\n2".getBytes()))));
            cache.remove(key);
            assertNull(cache.get(key));
        } finally {
            cache.close();
        }
    }
}
