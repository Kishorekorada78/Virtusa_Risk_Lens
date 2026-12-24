package com.risklens.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.*;
import com.risklens.repo.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

/** Read models for the workspace. All member and operational data is scoped to the current organisation. */
@Service
public class WorkspaceInsightsService {
    private final CurrentUserService current;
    private final RiskPredictionRepository predictions;
    private final ScoringRunRepository runs;
    private final DatasetRepository datasets;
    private final InterventionRepository interventions;
    private final AlertReadRepository reads;
    private final AuditService audit;
    private final ObjectMapper mapper;

    public WorkspaceInsightsService(CurrentUserService current, RiskPredictionRepository predictions,
            ScoringRunRepository runs, DatasetRepository datasets, InterventionRepository interventions,
            AlertReadRepository reads, AuditService audit, ObjectMapper mapper) {
        this.current = current;
        this.predictions = predictions;
        this.runs = runs;
        this.datasets = datasets;
        this.interventions = interventions;
        this.reads = reads;
        this.audit = audit;
        this.mapper = mapper;
    }

    public record ScorePoint(Instant scoredAt, LocalDate effectiveDate, int score, String tier,
                             String modelVersion, String horizon) {}
    public record RiskAlert(UUID id, String memberId, int score, Integer previousScore,
                            String modelVersion, Instant scoredAt, boolean read) {}
    public record FollowUp(UUID id, String memberId, String owner, LocalDate dueDate, String channel, String status) {}
    public record FollowUpUpdate(LocalDate dueDate, String status) {}
    public record QualityRow(UUID id, String name, Instant uploadedAt, String status, int rows,
                             int validRows, int quarantinedRows, double missingCellPct, int duplicates, int invalidDates) {}
    public record RunRow(UUID id, Instant completedAt, String status, String modelVersion, String dataOrigin,
                         int scored, int quarantined, int highThreshold, int mediumThreshold) {}
    public record ModelMonitor(String modelVersion, String dataOrigin, String horizon, Double rocAuc,
                               Double prAuc, Double brier, Double calibrationGap, Integer testRows) {}
    public record Distribution(Instant completedAt, long scored, Double meanScore, long highCount) {}
    public record Monitoring(List<QualityRow> datasets, List<RunRow> runs, ModelMonitor validation,
                             Distribution latestDistribution, Distribution previousDistribution) {}

    @Transactional(readOnly = true)
    public List<ScorePoint> history(String externalId) {
        UUID org = current.requireCurrentOrg().getId();
        List<RiskPredictionEntity> found = predictions.findByOrganizationIdAndDatasetManagerIdAndMemberExternalMemberIdAndScoringRunStatusOrderByScoredAtDesc(
                org, current.requireCurrentUser().getId(), externalId, "completed", PageRequest.of(0, 30));
        if (found.isEmpty()) throw missing("No recorded scores for this member.");
        List<ScorePoint> result = new ArrayList<>();
        for (RiskPredictionEntity p : found) {
            result.add(new ScorePoint(p.getScoredAt(), p.getDataset().getEffectiveDate(), p.getRiskScore(),
                    p.getTier(), p.getModelVersion().getModelVersion(), p.getPredictionHorizon()));
        }
        Collections.reverse(result);
        return result;
    }

    @Transactional(readOnly = true)
    public List<RiskAlert> alerts() {
        UserEntity user = current.requireCurrentUser();
        UUID org = user.getOrganization().getId();
        List<ScoringRunEntity> recent = runs.findByOrganizationIdAndDatasetManagerIdAndStatusOrderByCompletedAtDesc(
                org, user.getId(), "completed", PageRequest.of(0, 2));
        if (recent.isEmpty()) return List.of();
        ScoringRunEntity latest = recent.get(0);
        Map<String, RiskPredictionEntity> previous = new HashMap<>();
        if (recent.size() > 1 && recent.get(1).getModelVersion().getId().equals(latest.getModelVersion().getId())
                && recent.get(1).getHighThreshold() == latest.getHighThreshold()) {
            for (RiskPredictionEntity p : predictions.findByScoringRunIdOrderByRiskScoreDesc(recent.get(1).getId())) {
                previous.put(p.getMember().getExternalMemberId(), p);
            }
        }
        List<RiskAlert> result = new ArrayList<>();
        for (RiskPredictionEntity p : predictions.findByScoringRunIdOrderByRiskScoreDesc(latest.getId())) {
            if (!"high".equalsIgnoreCase(p.getTier())) continue;
            RiskPredictionEntity prior = previous.get(p.getMember().getExternalMemberId());
            if (prior != null && !Objects.equals(prior.getPredictionHorizon(), p.getPredictionHorizon())) prior = null;
            if (prior != null && "high".equalsIgnoreCase(prior.getTier())) continue;
            boolean read = reads.existsById(readId(user.getId(), p.getId()));
            result.add(new RiskAlert(p.getId(), p.getMember().getExternalMemberId(), p.getRiskScore(),
                    prior == null ? null : prior.getRiskScore(), p.getModelVersion().getModelVersion(), p.getScoredAt(), read));
            if (result.size() == 50) break;
        }
        return result;
    }

    @Transactional
    public void readAlert(UUID predictionId) {
        UserEntity user = current.requireCurrentUser();
        UUID org = user.getOrganization().getId();
        RiskPredictionEntity p = predictions.findById(predictionId).orElseThrow(() -> missing("Alert not found."));
        if (!user.getId().equals(p.getDataset().getManagerId()) || !p.getOrganization().getId().equals(org) || !"high".equalsIgnoreCase(p.getTier())) throw missing("Alert not found.");
        UUID id = readId(user.getId(), predictionId);
        if (!reads.existsById(id)) reads.save(new AlertReadEntity(id, org, user.getId(), predictionId, Instant.now()));
    }

    @Transactional(readOnly = true)
    public List<FollowUp> followUps(String status) {
        if (!Set.of("assigned", "completed").contains(status)) throw bad("Invalid follow-up status.");
        UUID org = current.requireCurrentOrg().getId();
        return interventions.findByOrganizationIdAndMemberDatasetManagerIdAndStatusOrderByDueDateAscCreatedAtDesc(org, current.requireCurrentUser().getId(), status, PageRequest.of(0, 200)).stream()
                .map(this::followUp).toList();
    }

    @Transactional
    public FollowUp updateFollowUp(UUID id, FollowUpUpdate update) {
        UserEntity user = current.requireCurrentUser();
        UUID org = user.getOrganization().getId();
        InterventionEntity item = interventions.findByIdAndOrganizationId(id, org)
                .filter(i -> user.getId().equals(i.getMember().getDataset().getManagerId()))
                .orElseThrow(() -> missing("Follow-up not found."));
        if (update == null || (update.dueDate() == null && update.status() == null))
            throw bad("Provide a due date or status.");
        if (update.status() != null && !Set.of("assigned", "completed").contains(update.status()))
            throw bad("Status must be assigned or completed.");
        if (update.dueDate() != null && update.dueDate().isBefore(LocalDate.now()))
            throw bad("Choose today or a future due date.");
        if (update.dueDate() != null) item.setDueDate(update.dueDate());
        if (update.status() != null) item.setStatus(update.status());
        interventions.save(item);
        MemberEntity member = item.getMember();
        member.setAssignedTo(interventions.findFirstByMemberIdAndStatusOrderByCreatedAtDesc(member.getId(), "assigned")
                .map(InterventionEntity::getOwnerName).orElse(null));
        member.setUpdatedAt(Instant.now());
        audit.record(user.getOrganization(), user, "outreach", "Updated follow-up",
                "Updated outreach for member " + item.getMember().getExternalMemberId() + ".");
        return followUp(item);
    }

    public record PatientScore(String memberId, String ageBand, String reportedConditions, int visits90d, int chronicCount,
                               int score, String tier) {}
    public record DatasetScores(UUID datasetId, UUID runId, Instant completedAt, String horizon, List<PatientScore> patients) {}

    @Transactional(readOnly = true)
    public DatasetScores datasetScores(UUID datasetId) {
        UUID org = current.requireCurrentOrg().getId();
        datasets.findByIdAndOrganizationId(datasetId, org).orElseThrow(() -> missing("Dataset not found."));
        var latest = runs.findFirstByDatasetIdAndStatusOrderByCompletedAtDesc(datasetId, "completed");
        if (latest.isEmpty()) return new DatasetScores(datasetId, null, null, null, List.of());
        return scoresForRun(datasetId, latest.get());
    }

    DatasetScores scoresForRun(UUID datasetId, ScoringRunEntity run) {
        // Keep one result per patient within this upload, preserving descending score order.
        Map<String, PatientScore> unique = new LinkedHashMap<>();
        for (var prediction : predictions.findByScoringRunIdOrderByRiskScoreDesc(run.getId())) {
            var member = prediction.getMember();
            String id = member.getExternalMemberId().trim();
            unique.putIfAbsent(id, new PatientScore(id, member.getAgeBand(), member.getReportedConditions(), member.getVisitCount90d(),
                    member.getChronicCount(), prediction.getRiskScore(), prediction.getTier()));
        }
        return new DatasetScores(datasetId, run.getId(), run.getCompletedAt(), run.getModelVersion().getPredictionHorizon(),
                List.copyOf(unique.values()));
    }

    @Transactional(readOnly = true)
    public Monitoring monitoring() {
        UUID org = current.requireCurrentOrg().getId();
        List<QualityRow> quality = datasets.findByOrganizationIdOrderByCreatedAtDesc(org, PageRequest.of(0, 20)).stream()
                .map(d -> new QualityRow(d.getId(), d.getName(), d.getCreatedAt(), d.getStatus(), d.getRowCount(),
                        d.getValidRowCount(), d.getQuarantinedRowCount(), d.getMissingCellPct(),
                        d.getDuplicateMemberIds(), d.getInvalidDates())).toList();
        List<ScoringRunEntity> recent = runs.findByOrganizationIdAndStatusOrderByCompletedAtDesc(
                org, "completed", PageRequest.of(0, 20));
        List<RunRow> runRows = recent.stream().map(r -> new RunRow(r.getId(), r.getCompletedAt(), r.getStatus(),
                r.getModelVersion().getModelVersion(), r.getModelVersion().getDataOrigin(), r.getScoredCount(),
                r.getQuarantinedCount(), r.getHighThreshold(), r.getMediumThreshold())).toList();
        ModelMonitor validation = recent.isEmpty() ? null : validation(recent.get(0).getModelVersion());
        Distribution latest = recent.isEmpty() ? null : distribution(recent.get(0));
        Distribution previous = recent.size() > 1 && recent.get(1).getModelVersion().getId()
                .equals(recent.get(0).getModelVersion().getId())
                && recent.get(1).getHighThreshold() == recent.get(0).getHighThreshold()
                ? distribution(recent.get(1)) : null;
        return new Monitoring(quality, runRows, validation, latest, previous);
    }

    private Distribution distribution(ScoringRunEntity run) {
        UUID id = run.getId();
        return new Distribution(run.getCompletedAt(), predictions.countByScoringRunId(id),
                predictions.averageScore(id), predictions.countByScoringRunIdAndTier(id, "high"));
    }

    private ModelMonitor validation(ModelVersionEntity model) {
        Map<String, Object> report = Map.of();
        try {
            if (model.getEvaluationJson() != null) report = mapper.readValue(model.getEvaluationJson(), new TypeReference<>() {});
        } catch (Exception ignored) { /* Missing or invalid evidence is shown as unavailable. */ }
        if (!model.getModelVersion().equals(report.get("modelVersion"))) report = Map.of();
        Map<?, ?> metrics = report.get("testMetrics") instanceof Map<?, ?> m ? m : Map.of();
        Map<?, ?> splits = report.get("splits") instanceof Map<?, ?> m ? m : Map.of();
        return new ModelMonitor(model.getModelVersion(), model.getDataOrigin(), model.getPredictionHorizon(),
                number(metrics.get("rocAuc")), number(metrics.get("prAuc")), number(metrics.get("brierScore")),
                number(metrics.get("meanCalibrationGap")),
                splits.get("testRows") instanceof Number n ? n.intValue() : null);
    }

    private static Double number(Object value) {
        return value instanceof Number n && Double.isFinite(n.doubleValue()) ? n.doubleValue() : null;
    }
    private FollowUp followUp(InterventionEntity item) {
        return new FollowUp(item.getId(), item.getMember().getExternalMemberId(), item.getOwnerName(),
                item.getDueDate(), item.getChannel(), item.getStatus());
    }
    private static UUID readId(UUID user, UUID prediction) {
        return UUID.nameUUIDFromBytes((user + ":" + prediction).getBytes(StandardCharsets.UTF_8));
    }
    private static ResponseStatusException missing(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
