package com.risklens.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.*;
import com.risklens.repo.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WorkspaceInsightsServiceTest {
    @Mock CurrentUserService current;
    @Mock RiskPredictionRepository predictions;
    @Mock ScoringRunRepository runs;
    @Mock DatasetRepository datasets;
    @Mock InterventionRepository interventions;
    @Mock AlertReadRepository reads;
    @Mock AuditService audit;
    WorkspaceInsightsService service;
    OrganizationEntity org;
    UserEntity user;

    @BeforeEach
    void setup() {
        org = new OrganizationEntity();
        org.setId(UUID.randomUUID());
        user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setOrganization(org);
        service = new WorkspaceInsightsService(current, predictions, runs, datasets, interventions, reads, audit, new ObjectMapper());
    }

    @Test
    void historyIsScopedAndReturnedChronologically() {
        when(current.requireCurrentOrg()).thenReturn(org);
        when(current.requireCurrentUser()).thenReturn(user);
        var newer = prediction("M1", 72, "high", Instant.parse("2026-12-02T00:00:00Z"));
        var older = prediction("M1", 40, "medium", Instant.parse("2026-12-01T00:00:00Z"));
        when(predictions.findByOrganizationIdAndDatasetManagerIdAndMemberExternalMemberIdAndScoringRunStatusOrderByScoredAtDesc(
                org.getId(), user.getId(), "M1", "completed", PageRequest.of(0, 30))).thenReturn(List.of(newer, older));
        var history = service.history("M1");
        assertEquals(List.of(40, 72), history.stream().map(WorkspaceInsightsService.ScorePoint::score).toList());
    }

    @Test
    void alertReadRejectsOtherOrganisations() {
        when(current.requireCurrentUser()).thenReturn(user);
        var p = prediction("M1", 72, "high", Instant.now());
        var other = new OrganizationEntity();
        other.setId(UUID.randomUUID());
        p.setOrganization(other);
        UUID id = UUID.randomUUID();
        when(predictions.findById(id)).thenReturn(Optional.of(p));
        assertThrows(ResponseStatusException.class, () -> service.readAlert(id));
        verifyNoInteractions(reads);
    }

    @Test
    void alertsIncludeNewHighTierButExcludePersistentlyHighMembers() {
        when(current.requireCurrentUser()).thenReturn(user);
        var model = new ModelVersionEntity();
        model.setId(UUID.randomUUID());
        var latest = new ScoringRunEntity();
        latest.setId(UUID.randomUUID());
        latest.setModelVersion(model);
        var previous = new ScoringRunEntity();
        previous.setId(UUID.randomUUID());
        previous.setModelVersion(model);
        when(runs.findByOrganizationIdAndDatasetManagerIdAndStatusOrderByCompletedAtDesc(eq(org.getId()), eq(user.getId()), eq("completed"), any()))
                .thenReturn(List.of(latest, previous));
        var now = Instant.now();
        var newlyHigh = prediction("M1", 75, "high", now);
        newlyHigh.setId(UUID.randomUUID());
        var stillHigh = prediction("M2", 80, "high", now);
        stillHigh.setId(UUID.randomUUID());
        when(predictions.findByScoringRunIdOrderByRiskScoreDesc(latest.getId())).thenReturn(List.of(stillHigh, newlyHigh));
        when(predictions.findByScoringRunIdOrderByRiskScoreDesc(previous.getId())).thenReturn(List.of(
                prediction("M2", 70, "high", now.minusSeconds(60)),
                prediction("M1", 45, "medium", now.minusSeconds(60))));
        var alerts = service.alerts();
        assertEquals(1, alerts.size());
        assertEquals("M1", alerts.get(0).memberId());
        assertEquals(45, alerts.get(0).previousScore());
    }

    @Test
    void followUpUpdateIsScopedAndRejectsInvalidStatus() {
        when(current.requireCurrentUser()).thenReturn(user);
        UUID id = UUID.randomUUID();
        var item = new InterventionEntity();
        var member = new MemberEntity();
        var dataset = new DatasetEntity();
        dataset.setManagerId(user.getId());
        member.setDataset(dataset);
        item.setMember(member);
        when(interventions.findByIdAndOrganizationId(id, org.getId())).thenReturn(Optional.of(item));
        assertThrows(ResponseStatusException.class, () -> service.updateFollowUp(id,
                new WorkspaceInsightsService.FollowUpUpdate(null, "unknown")));
        verify(interventions, never()).save(any());
    }

    @Test
    void missingValidationIsNotReportedAsZero() {
        when(current.requireCurrentOrg()).thenReturn(org);
        var run = new ScoringRunEntity();
        run.setId(UUID.randomUUID());
        var model = new ModelVersionEntity();
        model.setId(UUID.randomUUID());
        model.setModelVersion("v1");
        model.setDataOrigin("synthetic");
        model.setPredictionHorizon("365 days");
        run.setModelVersion(model);
        when(runs.findByOrganizationIdAndStatusOrderByCompletedAtDesc(eq(org.getId()), eq("completed"), any()))
                .thenReturn(List.of(run));
        var result = service.monitoring();
        assertNull(result.validation().rocAuc());
        assertNull(result.previousDistribution());
    }

    @Test
    void scoresAreUniqueWithinLatestCompletedRunOfSelectedUpload() {
        when(current.requireCurrentOrg()).thenReturn(org);
        UUID id = UUID.randomUUID();
        when(datasets.findByIdAndOrganizationId(id, org.getId())).thenReturn(Optional.of(new DatasetEntity()));
        var run = new ScoringRunEntity();
        run.setId(UUID.randomUUID());
        run.setModelVersion(new ModelVersionEntity());
        when(runs.findFirstByDatasetIdAndStatusOrderByCompletedAtDesc(id, "completed"))
                .thenReturn(Optional.empty(), Optional.of(run));
        assertTrue(service.datasetScores(id).patients().isEmpty());
        var now = Instant.now();
        when(predictions.findByScoringRunIdOrderByRiskScoreDesc(run.getId())).thenReturn(List.of(
                prediction("M2", 85, "high", now), prediction("M2 ", 85, "high", now),
                prediction("M1", 21, "low", now)));
        var rows = service.datasetScores(id).patients();
        assertEquals(2, rows.size());
        assertEquals("M2", rows.get(0).memberId());
        assertEquals(21, rows.get(1).score());
    }

    @Test
    void cannotReadOtherOrganizationsUpload() {
        when(current.requireCurrentOrg()).thenReturn(org);
        assertThrows(ResponseStatusException.class, () -> service.datasetScores(UUID.randomUUID()));
        verifyNoInteractions(runs, predictions);
    }

    private RiskPredictionEntity prediction(String id, int score, String tier, Instant at) {
        var member = new MemberEntity();
        member.setExternalMemberId(id);
        var model = new ModelVersionEntity();
        model.setModelVersion("v1");
        var dataset = new DatasetEntity();
        var p = new RiskPredictionEntity();
        p.setMember(member);
        p.setModelVersion(model);
        p.setDataset(dataset);
        p.setRiskScore(score);
        p.setTier(tier);
        p.setScoredAt(at);
        p.setPredictionHorizon("365 days");
        return p;
    }

    @Test
    void rejectsAnotherWardEvenWithinSameHospital() {
        when(current.requireCurrentUser()).thenReturn(user);
        var other = prediction("M1", 72, "high", Instant.now());
        other.getDataset().setManagerId(UUID.randomUUID());
        var id = UUID.randomUUID();
        when(predictions.findById(id)).thenReturn(Optional.of(other));
        assertThrows(ResponseStatusException.class, () -> service.readAlert(id));
    }
}
