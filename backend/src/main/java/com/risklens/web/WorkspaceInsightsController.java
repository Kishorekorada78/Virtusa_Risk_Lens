package com.risklens.web;

import com.risklens.service.WorkspaceInsightsService;
import com.risklens.service.WorkspaceInsightsService.*;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/insights")
public class WorkspaceInsightsController {
    private final WorkspaceInsightsService service;
    public WorkspaceInsightsController(WorkspaceInsightsService service) { this.service = service; }

    @GetMapping("/members/{id}/history")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public List<ScorePoint> history(@PathVariable String id) { return service.history(id); }

    @GetMapping("/alerts")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public List<RiskAlert> alerts() { return service.alerts(); }

    @PostMapping("/alerts/{id}/read")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public void readAlert(@PathVariable UUID id) { service.readAlert(id); }

    @GetMapping("/follow-ups")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public List<FollowUp> followUps(@RequestParam(defaultValue = "assigned") String status) { return service.followUps(status); }

    @PatchMapping("/follow-ups/{id}")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public FollowUp updateFollowUp(@PathVariable UUID id, @RequestBody FollowUpUpdate update) {
        return service.updateFollowUp(id, update);
    }

    @GetMapping("/monitoring/{datasetId}/scores")
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public DatasetScores datasetScores(@PathVariable UUID datasetId) {
        return service.datasetScores(datasetId);
    }

    @GetMapping("/monitoring")
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public Monitoring monitoring() { return service.monitoring(); }
}
