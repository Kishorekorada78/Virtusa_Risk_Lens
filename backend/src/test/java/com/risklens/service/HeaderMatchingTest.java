package com.risklens.service;

import com.risklens.ml.MlServiceClient.MlMappingSuggestion;
import org.junit.jupiter.api.Test;
import java.util.List;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.assertEquals;

class HeaderMatchingTest {
    private MlMappingSuggestion candidate(String source, String method) {
        return new MlMappingSuggestion(source, "ed_visits_90d", "ED", "", 0.99, true, method);
    }

    @Test
    void priorityIsIndependentOfOrderAndRejectsTies() {
        var exact = candidate("ed_visits_90d", "exact");
        var synonym = candidate("er_visits_90d", "synonym");
        var alias = candidate("emergency_visits_90d", "synonym");
        var fuzzy = candidate("emergency_visits_year", "fuzzy");
        var expected = Map.of("ed_visits_90d", "ed_visits_90d");
        assertEquals(expected, DatasetService.buildTargetToSourceMap(List.of(exact, fuzzy, synonym)));
        assertEquals(expected, DatasetService.buildTargetToSourceMap(List.of(alias, synonym, fuzzy, exact)));
        assertEquals(Map.of("ed_visits_90d", "er_visits_90d"),
                DatasetService.buildTargetToSourceMap(List.of(fuzzy, synonym)));
        assertEquals(Map.of(), DatasetService.buildTargetToSourceMap(List.of(alias, synonym, fuzzy)));
        assertEquals(Map.of(), DatasetService.buildTargetToSourceMap(List.of(exact, candidate("ED Visits 90d", "exact"))));
    }
}
