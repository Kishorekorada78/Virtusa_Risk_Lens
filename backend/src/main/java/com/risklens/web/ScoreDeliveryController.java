package com.risklens.web;

import com.risklens.service.ScoreDeliveryService;
import com.risklens.service.WorkspaceInsightsService.DatasetScores;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/score-deliveries")
public class ScoreDeliveryController {
    private final ScoreDeliveryService service;
    public ScoreDeliveryController(ScoreDeliveryService service) { this.service = service; }

    @GetMapping("/{runId}/managers")
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public List<ScoreDeliveryService.Manager> managers(@PathVariable UUID runId) {
        return service.managers(runId);
    }

    @PostMapping("/{runId}/send/{recipientId}")
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public void send(@PathVariable UUID runId, @PathVariable UUID recipientId) {
        service.send(runId, recipientId);
    }

    @GetMapping
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public List<ScoreDeliveryService.Delivery> inbox() { return service.inbox(); }

    @PostMapping("/{id}/open")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public DatasetScores open(@PathVariable UUID id) { return service.open(id); }
}
