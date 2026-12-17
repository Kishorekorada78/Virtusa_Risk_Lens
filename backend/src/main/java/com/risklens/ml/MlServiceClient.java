package com.risklens.ml;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Component
public class MlServiceClient {

    private final RestClient restClient;

    public MlServiceClient(RestClient mlRestClient) {
        this.restClient = mlRestClient;
    }

    public Map<String, Object> getModelInfo() {
        return restClient.get()
                .uri("/ml/model-info")
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
    }

    public Map<String, Object> getEvaluation() {
        return restClient.get()
                .uri("/ml/evaluation")
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
    }

    public MlMappingSuggestResponse suggestMappings(List<String> headers) {
        return restClient.post()
                .uri("/ml/mapping/suggest")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("headers", headers))
                .retrieve()
                .body(MlMappingSuggestResponse.class);
    }

    public MlValidateResponse validateRows(
            List<Map<String, String>> rows,
            Map<String, String> mappings,
            Map<String, String> encounterRules
    ) {
        return restClient.post()
                .uri("/ml/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "rows", rows,
                        "mappings", mappings,
                        "encounterRules", encounterRules
                ))
                .retrieve()
                .body(MlValidateResponse.class);
    }

    /** Validation for upload preview and registration needs issues and metrics only. */
    public MlValidateResponse validateRowsSummary(List<Map<String, String>> rows, Map<String, String> mappings) {
        return restClient.post()
                .uri("/ml/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("rows", rows, "mappings", mappings, "encounterRules", Map.of(), "summaryOnly", true))
                .retrieve()
                .body(MlValidateResponse.class);
    }

    public MlPredictBatchResponse predictBatch(
            List<Map<String, Object>> rows,
            int highThreshold,
            int mediumThreshold
    ) {
        return restClient.post()
                .uri("/ml/predict/batch")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "rows", rows,
                        "highThreshold", highThreshold,
                        "mediumThreshold", mediumThreshold
                ))
                .retrieve()
                .body(MlPredictBatchResponse.class);
    }

    public record MlMappingSuggestion(
            String source,
            String target,
            String targetLabel,
            String description,
            double confidence,
            boolean required,
            String matchMethod
    ) {
    }

    public record MlMappingSuggestResponse(
            List<MlMappingSuggestion> suggestions,
            List<String> missingRequiredTargets,
            List<String> targetOptions
    ) {
    }

    public record MlValidationIssue(
            int rowNumber,
            String memberId,
            String field,
            String code,
            String severity,
            String message
    ) {
    }

    public record MlValidationCheck(
            String id,
            String label,
            boolean passed,
            String detail
    ) {
    }

    public record MlQualityMetrics(
            int rowCount,
            int columnCount,
            int validRowCount,
            int quarantinedRowCount,
            double missingCellPct,
            int duplicateMemberIds,
            int invalidDates,
            List<String> columnsDetected
    ) {
    }

    public record MlValidateResponse(
            boolean allPassed,
            List<MlValidationCheck> checks,
            MlQualityMetrics quality,
            List<MlValidationIssue> issues,
            List<Map<String, Object>> validRows,
            List<Map<String, Object>> quarantinedRows
    ) {
    }

    public record MlReasonContribution(
            String id,
            String label,
            String direction,
            double weight,
            String detail
    ) {
    }

    public record MlMemberPrediction(
            String memberId,
            String ageBand,
            double riskProbability,
            int riskScore,
            String tier,
            List<MlReasonContribution> reasons,
            String summary,
            int visitCount90d,
            int chronicCount
    ) {
    }

    public record MlPredictBatchResponse(
            String modelName,
            String modelVersion,
            String predictionHorizon,
            Map<String, Integer> thresholds,
            int scoredCount,
            List<MlMemberPrediction> predictions
    ) {
    }
}
