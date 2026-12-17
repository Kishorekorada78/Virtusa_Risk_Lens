package com.risklens.web;

import com.risklens.domain.UserEntity;
import com.risklens.service.AuditService;
import com.risklens.service.CurrentUserService;
import java.util.List;
import java.util.Map;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

/** Authenticated access to research readmission models. No patient identifiers are accepted. */
@RestController
@RequestMapping("/api/disease-risk")
@PreAuthorize("hasAnyRole('CARE_MANAGER', 'DATA_ENGINEER')")
public class DiseaseRiskController {
    private final RestClient mlRestClient;
    private final CurrentUserService currentUser;
    private final AuditService auditService;

    public DiseaseRiskController(RestClient mlRestClient, CurrentUserService currentUser, AuditService auditService) {
        this.mlRestClient = mlRestClient;
        this.currentUser = currentUser;
        this.auditService = auditService;
    }

    @GetMapping("/models")
    public Map<String, Object> models() {
        try {
            return mlRestClient.get().uri("/ml/disease-risk/models").retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Risk service is unavailable.");
        }
    }

    @PostMapping("/score")
    public Map<String, Object> score(@RequestBody Map<String, Object> request) {
        Map<String, Object> result = forward("/ml/disease-risk/score", request);
        recordActivity(result.get("modelId"), 1);
        return result;
    }

    @PostMapping("/score-batch")
    public Map<String, Object> scoreBatch(@RequestBody Map<String, Object> request) {
        Map<String, Object> result = forward("/ml/disease-risk/score-batch", request);
        if (result.get("results") instanceof List<?> rows && !rows.isEmpty()
                && rows.getFirst() instanceof Map<?, ?> first) {
            recordActivity(first.get("modelId"), rows.size());
        }
        return result;
    }

    private void recordActivity(Object modelId, int count) {
        UserEntity user = currentUser.requireCurrentUser();
        auditService.record(user.getOrganization(), user, "model", "Disease research estimate",
                "Model " + modelId + ", encounter count " + count + ". No clinical fields retained in this event.");
    }

    private Map<String, Object> forward(String path, Map<String, Object> request) {
        try {
            return mlRestClient.post().uri(path).body(request).retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().is4xxClientError()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check the selected model and clinical fields.");
            }
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Risk model is unavailable.");
        } catch (RestClientException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Risk service is unavailable.");
        }
    }
}
