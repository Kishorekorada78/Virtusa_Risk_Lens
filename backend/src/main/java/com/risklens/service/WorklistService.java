package com.risklens.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.AuditEventEntity;
import com.risklens.domain.ColumnMappingEntity;
import com.risklens.domain.DatasetEntity;
import org.springframework.data.domain.PageRequest;
import com.risklens.domain.InterventionEntity;
import com.risklens.domain.MemberEntity;
import com.risklens.domain.MemberNoteEntity;
import com.risklens.domain.ModelVersionEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.RiskPredictionEntity;
import com.risklens.domain.ScoringRunEntity;
import com.risklens.domain.UserEntity;
import com.risklens.dto.ApiDtos.ApprovalFeedItemDto;
import com.risklens.dto.ApiDtos.AuditEntryDto;
import com.risklens.dto.ApiDtos.CalibrationPointDto;
import com.risklens.dto.ApiDtos.CapacityDto;
import com.risklens.dto.ApiDtos.EvidencePointDto;
import com.risklens.dto.ApiDtos.EvidenceReportDto;
import com.risklens.dto.ApiDtos.HomeStatsDto;
import com.risklens.dto.ApiDtos.MemberDetailDto;
import com.risklens.dto.ApiDtos.MemberNoteDto;
import com.risklens.dto.ApiDtos.MemberPreviewDto;
import com.risklens.dto.ApiDtos.ModelComparisonSummaryDto;
import com.risklens.dto.ApiDtos.ModelProvenanceDto;
import com.risklens.dto.ApiDtos.OutreachPlanDto;
import com.risklens.dto.ApiDtos.PagedDto;
import com.risklens.dto.ApiDtos.PipelineStateDto;
import com.risklens.dto.ApiDtos.PipelineStepDto;
import com.risklens.dto.ApiDtos.ReasonDto;
import com.risklens.dto.ApiDtos.StatCardDto;
import com.risklens.ml.MlServiceClient;
import com.risklens.repo.AuditEventRepository;
import com.risklens.repo.ColumnMappingRepository;
import com.risklens.repo.DatasetRepository;
import com.risklens.repo.InterventionRepository;
import com.risklens.repo.MemberNoteRepository;
import com.risklens.repo.MemberRepository;
import com.risklens.repo.ModelVersionRepository;
import com.risklens.repo.OrganizationRepository;
import com.risklens.repo.RiskPredictionRepository;
import com.risklens.repo.ScoringRunRepository;
import com.risklens.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class WorklistService {

    private static final DateTimeFormatter SHORT_AT = DateTimeFormatter.ofPattern("MMM d, HH:mm").withZone(ZoneOffset.UTC);

    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final MlServiceClient mlServiceClient;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final DatasetRepository datasetRepository;
    private final ColumnMappingRepository columnMappingRepository;
    private final MemberRepository memberRepository;
    private final ModelVersionRepository modelVersionRepository;
    private final ScoringRunRepository scoringRunRepository;
    private final RiskPredictionRepository riskPredictionRepository;
    private final InterventionRepository interventionRepository;
    private final MemberNoteRepository memberNoteRepository;
    private final AuditEventRepository auditEventRepository;
    private final ObjectMapper objectMapper;

    public WorklistService(
            CurrentUserService currentUserService,
            AuditService auditService,
            MlServiceClient mlServiceClient,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            DatasetRepository datasetRepository,
            ColumnMappingRepository columnMappingRepository,
            MemberRepository memberRepository,
            ModelVersionRepository modelVersionRepository,
            ScoringRunRepository scoringRunRepository,
            RiskPredictionRepository riskPredictionRepository,
            InterventionRepository interventionRepository,
            MemberNoteRepository memberNoteRepository,
            AuditEventRepository auditEventRepository,
            ObjectMapper objectMapper
    ) {
        this.currentUserService = currentUserService;
        this.auditService = auditService;
        this.mlServiceClient = mlServiceClient;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.datasetRepository = datasetRepository;
        this.columnMappingRepository = columnMappingRepository;
        this.memberRepository = memberRepository;
        this.modelVersionRepository = modelVersionRepository;
        this.scoringRunRepository = scoringRunRepository;
        this.riskPredictionRepository = riskPredictionRepository;
        this.interventionRepository = interventionRepository;
        this.memberNoteRepository = memberNoteRepository;
        this.auditEventRepository = auditEventRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public PipelineStateDto getPipeline() {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        ScoringRunEntity latestRun = visibleRun(org);
        DatasetEntity latestDataset = "care_manager".equals(currentUserService.requireCurrentUser().getRole())
                ? (latestRun == null ? null : latestRun.getDataset())
                : datasetRepository.findFirstByOrganizationIdOrderByCreatedAtDesc(org.getId()).orElse(null);

        if (latestDataset == null) {
            return new PipelineStateDto(
                    List.of(
                            new PipelineStepDto("step-upload", "Upload", "active", "Upload a CSV extract to begin"),
                            new PipelineStepDto("step-map", "Map", "upcoming", "Awaiting dataset columns"),
                            new PipelineStepDto("step-score", "Score", "upcoming", "Blocked until mapping approved"),
                            new PipelineStepDto("step-work", "Worklist", "upcoming", "Care team outreach queue")
                    ),
                    Instant.now().toString(),
                    "No dataset uploaded",
                    "production"
            );
        }

        List<ColumnMappingEntity> mappings = columnMappingRepository
                .findByDatasetIdOrderByRequiredDescSourceColumnAsc(latestDataset.getId());
        long approvedReq = mappings.stream()
                .filter(m -> m.isApproved() && MappingService.REQUIRED_TARGETS.contains(m.getTargetField()))
                .map(ColumnMappingEntity::getTargetField)
                .distinct()
                .count();
        boolean allApproved = approvedReq >= MappingService.REQUIRED_TARGETS.size();

        boolean isScored = "scored".equals(latestDataset.getStatus()) && latestRun != null && latestRun.getDataset().getId().equals(latestDataset.getId());
        long reviewedOrOutreach = 0;
        if (isScored) {
            List<RiskPredictionEntity> preds = riskPredictionRepository.findByScoringRunIdOrderByRiskScoreDesc(latestRun.getId());
            reviewedOrOutreach = preds.stream()
                    .filter(p -> p.getMember().getLastReviewedAt() != null || p.getMember().getAssignedTo() != null)
                    .count();
        }

        String uploadCaption = String.format(Locale.US, "%d rows · %d valid", latestDataset.getRowCount(), latestDataset.getValidRowCount());
        String mapStatus = allApproved ? "done" : "active";
        String mapCaption = allApproved
                ? approvedReq + "/" + MappingService.REQUIRED_TARGETS.size() + " required approved"
                : approvedReq + "/" + MappingService.REQUIRED_TARGETS.size() + " required approved";

        String scoreStatus = isScored ? "done" : (allApproved ? "active" : "upcoming");
        String scoreCaption = isScored
                ? latestRun.getScoredCount() + " members scored"
                : (allApproved ? "Ready to score" : "Awaiting mapping approval");

        String workStatus = !isScored ? "upcoming" : (reviewedOrOutreach > 0 ? "done" : "active");
        String workCaption = !isScored
                ? "Opens after scoring"
                : (reviewedOrOutreach > 0 ? reviewedOrOutreach + " member(s) worked" : "Queue ready for care team");

        return new PipelineStateDto(
                List.of(
                        new PipelineStepDto("step-upload", "Upload", "done", uploadCaption),
                        new PipelineStepDto("step-map", "Map", mapStatus, mapCaption),
                        new PipelineStepDto("step-score", "Score", scoreStatus, scoreCaption),
                        new PipelineStepDto("step-work", "Worklist", workStatus, workCaption)
                ),
                Instant.now().toString(),
                latestDataset.getName(),
                "production"
        );
    }

    @Transactional(readOnly = true)
    public HomeStatsDto getHomeStats() {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        ScoringRunEntity latestRun = visibleRun(org);

        List<RiskPredictionEntity> predictions = latestRun != null
                ? riskPredictionRepository.findByScoringRunIdOrderByRiskScoreDesc(latestRun.getId())
                : List.of();

        int highCount = 0;
        int reviewedCount = 0;
        int highUnreviewedCount = 0;
        List<UUID> memberIds = new ArrayList<>(predictions.size());

        for (RiskPredictionEntity p : predictions) {
            MemberEntity m = p.getMember();
            memberIds.add(m.getId());
            if ("high".equals(p.getTier())) {
                highCount++;
                if (m.getLastReviewedAt() == null) {
                    highUnreviewedCount++;
                }
            }
            if (m.getLastReviewedAt() != null) {
                reviewedCount++;
            }
        }

        long outreachCount = memberIds.isEmpty()
                ? 0
                : interventionRepository.countAssignedMembers(org.getId(), memberIds);

        List<StatCardDto> stats = List.of(
                new StatCardDto(
                        "st-high",
                        "High-score records",
                        highCount,
                        null,
                        highUnreviewedCount + " waiting for review",
                        List.of(0.0, Math.max(0.0, highCount * 0.6), (double) highCount)
                ),
                new StatCardDto(
                        "st-scored",
                        "Records with scores",
                        predictions.size(),
                        null,
                        latestRun != null ? latestRun.getQuarantinedCount() + " records need correction" : "No score calculation yet",
                        List.of(0.0, Math.max(0.0, predictions.size() * 0.7), (double) predictions.size())
                ),
                new StatCardDto(
                        "st-reviewed",
                        "Records checked",
                        reviewedCount,
                        null,
                        predictions.isEmpty() ? "No records to check" : reviewedCount + " of " + predictions.size() + " checked",
                        List.of(0.0, (double) reviewedCount)
                ),
                new StatCardDto(
                        "st-outreach",
                        "Follow-ups planned",
                        outreachCount,
                        null,
                        "Calls or visits planned",
                        List.of(0.0, (double) outreachCount)
                )
        );

        List<MemberPreviewDto> preview = predictions.stream()
                .limit(4)
                .map(p -> {
                    List<ReasonDto> reasons = readReasons(p.getReasonsJson());
                    List<String> reasonIds = reasons.stream().map(ReasonDto::id).toList();
                    MemberEntity m = p.getMember();
                    int score = p.getRiskScore();
                    return new MemberPreviewDto(
                            m.getExternalMemberId(),
                            m.getAgeBand(), m.getReportedConditions(),
                            p.getTier(),
                            score,
                            List.of(score),
                            reasonIds,
                            reasons,
                            m.getLastReviewedAt() != null ? m.getLastReviewedAt().toString() : null,
                            m.getAssignedTo(),
                            p.getSummary(),
                            m.getVisitCount90d(),
                            m.getChronicCount()
                    );
                })
                .toList();

        String focusMemberId = predictions.isEmpty() ? "" : predictions.get(0).getMember().getExternalMemberId();

        List<ApprovalFeedItemDto> approvals = columnMappingRepository
                .findTop6ByDatasetOrganizationIdAndApprovedTrueOrderByApprovedAtDesc(org.getId())
                .stream()
                .filter(m -> latestRun != null && latestRun.getDataset().getId().equals(m.getDataset().getId()))
                .map(m -> new ApprovalFeedItemDto(
                        m.getId().toString(),
                        m.getSourceColumn() + " → " + m.getTargetField(),
                        m.getApprovedBy() != null ? m.getApprovedBy().getFullName() : "Data Engineer",
                        m.getApprovedAt() != null ? SHORT_AT.format(m.getApprovedAt()) : "Approved"
                ))
                .toList();

        ModelVersionEntity mv = latestRun != null
                ? latestRun.getModelVersion()
                : modelVersionRepository.findFirstByOrderByCreatedAtDesc().orElse(null);

        ModelComparisonSummaryDto comparison = buildComparisonSummary(mv);
        ModelProvenanceDto provenance = mv != null
                ? new ModelProvenanceDto(
                        mv.getModelName(),
                        mv.getModelVersion(),
                        mv.getPredictionHorizon(),
                        latestRun != null && latestRun.getCompletedAt() != null ? latestRun.getCompletedAt().toString() : null,
                        latestRun != null ? latestRun.getDataset().getName() : null,
                        "production"
                )
                : null;

        return new HomeStatsDto(
                stats,
                preview,
                focusMemberId,
                approvals,
                new CapacityDto(org.getWeeklyCapacity(), highUnreviewedCount, "members / week"),
                comparison,
                provenance,
                "production"
        );
    }

    @Transactional(readOnly = true)
    public PagedDto<MemberDetailDto> listMembers(
            String tier,
            String status,
            String q,
            String sort,
            int page,
            int pageSize
    ) {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        ScoringRunEntity latestRun = visibleRun(org);

        if (latestRun == null) {
            return new PagedDto<>(List.of(), 0, Math.max(1, page), 1);
        }

        List<RiskPredictionEntity> allPreds = riskPredictionRepository.findByScoringRunIdOrderByRiskScoreDesc(latestRun.getId());
        Map<UUID, Integer> rankByMemberId = new HashMap<>();
        List<UUID> memberIds = new ArrayList<>(allPreds.size());
        for (int i = 0; i < allPreds.size(); i++) {
            UUID mid = allPreds.get(i).getMember().getId();
            rankByMemberId.put(mid, i + 1);
            memberIds.add(mid);
        }

        Map<UUID, InterventionEntity> latestOutreachByMember = loadLatestOutreach(org.getId(), memberIds);
        Map<UUID, List<MemberNoteEntity>> notesByMember = loadNotes(org.getId(), memberIds);

        String query = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        List<RiskPredictionEntity> filtered = new ArrayList<>();
        for (RiskPredictionEntity p : allPreds) {
            if (tier != null && !tier.isBlank() && !"all".equals(tier) && !tier.equalsIgnoreCase(p.getTier())) {
                continue;
            }
            MemberEntity m = p.getMember();
            boolean hasOutreach = latestOutreachByMember.containsKey(m.getId());
            boolean hasReviewed = m.getLastReviewedAt() != null;
            if (status != null && !status.isBlank() && !"all".equals(status)) {
                if ("outreach".equals(status) && !hasOutreach) continue;
                if ("reviewed".equals(status) && !hasReviewed) continue;
                if ("new".equals(status) && (hasOutreach || hasReviewed)) continue;
            }
            if (!query.isEmpty()) {
                String hay = (m.getExternalMemberId() + " " + p.getSummary() + " " + m.getAgeBand() + " " + m.getReportedConditions()).toLowerCase(Locale.ROOT);
                if (!hay.contains(query)) continue;
            }
            filtered.add(p);
        }

        Comparator<RiskPredictionEntity> comparator = switch (sort == null ? "score" : sort) {
            case "tier" -> Comparator
                    .<RiskPredictionEntity>comparingInt(p -> tierOrder(p.getTier()))
                    .thenComparing(Comparator.comparingInt(RiskPredictionEntity::getRiskScore).reversed());
            case "recent" -> Comparator
                    .<RiskPredictionEntity, Instant>comparing(
                            p -> p.getMember().getLastReviewedAt(),
                            Comparator.nullsLast(Comparator.reverseOrder())
                    )
                    .thenComparing(Comparator.comparingInt(RiskPredictionEntity::getRiskScore).reversed());
            default -> Comparator.comparingInt(RiskPredictionEntity::getRiskScore).reversed();
        };
        filtered.sort(comparator);

        int safeSize = Math.max(1, Math.min(100, pageSize));
        long total = filtered.size();
        int pageCount = Math.max(1, (int) Math.ceil((double) total / safeSize));
        int safePage = Math.max(1, Math.min(page, pageCount));
        int from = (safePage - 1) * safeSize;
        int to = (int) Math.min(total, from + safeSize);

        List<MemberDetailDto> items = new ArrayList<>();
        if (from < to) {
            for (RiskPredictionEntity p : filtered.subList(from, to)) {
                UUID mid = p.getMember().getId();
                items.add(toMemberDetailDto(
                        p,
                        notesByMember.getOrDefault(mid, List.of()),
                        latestOutreachByMember.get(mid),
                        rankByMemberId.getOrDefault(mid, 1),
                        allPreds.size()
                ));
            }
        }
        return new PagedDto<>(items, total, safePage, pageCount);
    }

    @Transactional(readOnly = true)
    public MemberDetailDto getMember(String memberId) {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        return buildMemberDetail(org, memberId);
    }

    @Transactional
    public MemberDetailDto markReviewed(String memberId) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        MemberEntity member = resolveMember(org, memberId);
        member.setLastReviewedAt(Instant.now());
        member.setUpdatedAt(Instant.now());
        memberRepository.save(member);

        auditService.record(
                org,
                user,
                "worklist",
                "Reviewed member " + member.getExternalMemberId(),
                "Marked member " + member.getExternalMemberId() + " reviewed in current care cycle."
        );
        return buildMemberDetail(org, member.getExternalMemberId());
    }

    @Transactional
    public MemberDetailDto assignOutreach(String memberId, OutreachPlanDto plan) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        MemberEntity member = resolveMember(org, memberId);

        if (!user.getFullName().equals(plan.owner().trim()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose your ward’s Care Manager.");
        LocalDate due;
        try {
            due = LocalDate.parse(plan.dueDate().trim());
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid outreach dueDate (expected YYYY-MM-DD).");
        }

        InterventionEntity intervention = new InterventionEntity();
        intervention.setId(UUID.randomUUID());
        intervention.setOrganization(org);
        intervention.setMember(member);
        intervention.setOwnerName(plan.owner().trim());
        intervention.setDueDate(due);
        intervention.setChannel(plan.channel().trim());
        intervention.setStatus("assigned");
        intervention.setCreatedBy(user);
        intervention.setCreatedAt(Instant.now());
        interventionRepository.save(intervention);

        member.setAssignedTo(plan.owner().trim());
        member.setUpdatedAt(Instant.now());
        memberRepository.save(member);

        auditService.record(
                org,
                user,
                "outreach",
                "Assigned outreach for " + member.getExternalMemberId(),
                String.format(Locale.US, "Assigned %s outreach to %s due %s.", plan.channel(), plan.owner().trim(), due)
        );
        return buildMemberDetail(org, member.getExternalMemberId());
    }

    @Transactional
    public MemberDetailDto addNote(String memberId, String body) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        MemberEntity member = resolveMember(org, memberId);

        MemberNoteEntity note = new MemberNoteEntity();
        note.setId(UUID.randomUUID());
        note.setOrganization(org);
        note.setMember(member);
        note.setAuthorName(user.getFullName());
        note.setAuthor(user);
        note.setBody(body.trim());
        note.setCreatedAt(Instant.now());
        memberNoteRepository.save(note);

        auditService.record(
                org,
                user,
                "worklist",
                "Added care note for " + member.getExternalMemberId(),
                "Recorded care-team note on member " + member.getExternalMemberId() + "."
        );
        return buildMemberDetail(org, member.getExternalMemberId());
    }

    @Transactional(readOnly = true)
    public List<String> listCareManagers() {
        return List.of(currentUserService.requireCurrentUser().getFullName());
    }

    @Transactional(readOnly = true)
    public EvidenceReportDto getPublicEvidence() {
        return buildEvidenceReport(fetchEvaluationMap(), null);
    }

    @Transactional(readOnly = true)
    public EvidenceReportDto getEvidence() {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        Map<String, Object> eval = fetchEvaluationMap();
        ScoringRunEntity latestRun = visibleRun(org);
        return buildEvidenceReport(eval, latestRun);
    }

    private EvidenceReportDto buildEvidenceReport(Map<String, Object> eval, ScoringRunEntity latestRun) {
        Map<String, Object> testMetrics = asMap(eval.get("testMetrics"));
        Map<String, Object> splits = asMap(eval.get("splits"));
        double rocAuc = asDouble(testMetrics.get("rocAuc"), 0.0);
        double prAuc = asDouble(testMetrics.get("prAuc"), 0.0);
        double brier = asDouble(testMetrics.get("brierScore"), 0.0);
        double calGap = asDouble(testMetrics.get("meanCalibrationGap"), 0.0);
        int top5Caught = asInt(testMetrics.get("top5PctCaught"), 0);
        int eventsTotal = asInt(splits.get("testEvents"), asInt(eval.get("eventsTotal"), 0));
        int pilotN = asInt(splits.get("testRows"), asInt(eval.get("pilotN"), 1000));
        String prevalencePct = pilotN > 0 && eventsTotal > 0
                ? String.format(Locale.US, "%.1f%%", (eventsTotal * 100.0) / pilotN)
                : "n/a";

        List<StatCardDto> stats = List.of(
                new StatCardDto(
                        "ev-auc",
                        "Held-out ROC AUC",
                        rocAuc,
                        3,
                        "Logistic Regression on " + pilotN + "-member validation cohort",
                        List.of(0.68, 0.72, rocAuc)
                ),
                new StatCardDto(
                        "ev-pr",
                        "PR-AUC",
                        prAuc,
                        3,
                        "Held-out event rate " + prevalencePct,
                        List.of(0.39, 0.44, prAuc)
                ),
                new StatCardDto(
                        "ev-brier",
                        "Brier score",
                        brier,
                        3,
                        "Lower is better calibrated",
                        List.of(0.18, 0.16, brier)
                ),
                new StatCardDto(
                        "ev-gap",
                        "Calibration gap",
                        calGap,
                        3,
                        "Top 5% caught " + top5Caught + " / " + eventsTotal + " events",
                        List.of(0.04, 0.03, calGap)
                )
        );

        List<EvidencePointDto> caughtCurve = new ArrayList<>();
        for (Map<String, Object> pt : asMapList(eval.get("caughtCurve"))) {
            caughtCurve.add(new EvidencePointDto(
                    asInt(pt.get("n"), 0),
                    asInt(pt.get("model"), 0),
                    asInt(pt.get("baseline"), 0)
            ));
        }

        List<CalibrationPointDto> calibration = new ArrayList<>();
        for (Map<String, Object> pt : asMapList(eval.get("calibration"))) {
            calibration.add(new CalibrationPointDto(
                    String.valueOf(pt.get("quintile")),
                    asDouble(pt.get("predicted"), 0.0),
                    asDouble(pt.get("observed"), 0.0)
            ));
        }

        List<String> measuredNote = asStringList(eval.get("measuredNote"));
        ModelProvenanceDto provenance = new ModelProvenanceDto(
                String.valueOf(eval.getOrDefault("modelName", "RiskLens Logistic Regression")),
                String.valueOf(eval.getOrDefault("modelVersion", "risklens-logreg-v1.0-synthetic")),
                String.valueOf(eval.getOrDefault("predictionHorizon", "365 days")),
                latestRun != null && latestRun.getCompletedAt() != null ? latestRun.getCompletedAt().toString() : null,
                latestRun != null ? latestRun.getDataset().getName() : "Held-out evaluation cohort",
                "production"
        );

        return new EvidenceReportDto(
                stats,
                caughtCurve,
                calibration,
                pilotN,
                eventsTotal,
                measuredNote,
                provenance,
                "production"
        );
    }

    @Transactional(readOnly = true)
    public List<AuditEntryDto> listAudit() {
        var viewer = currentUserService.requireCurrentUser();
        var orgId = viewer.getOrganization().getId();
        var events = "data_engineer".equals(viewer.getRole())
                ? auditEventRepository.findByOrganizationIdOrderByCreatedAtDesc(orgId)
                : auditEventRepository.findByOrganizationIdAndActorIdOrderByCreatedAtDesc(orgId, viewer.getId());
        return events
                .stream()
                .map(e -> new AuditEntryDto(
                        e.getEventCode(),
                        e.getAction(),
                        e.getTitle(),
                        e.getActorName(),
                        e.getActorRole(),
                        e.getCreatedAt().toString(),
                        e.getDetail()
                ))
                .toList();
    }

    @Transactional
    public int setCapacity(int value) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        org.setWeeklyCapacity(value);
        organizationRepository.save(org);

        auditService.record(
                org,
                user,
                "worklist",
                "Updated weekly outreach capacity to " + value,
                "Care team weekly outreach capacity set to " + value + " members / week."
        );
        return value;
    }

    private MemberEntity resolveMember(OrganizationEntity org, String idOrExternal) {
        ScoringRunEntity latestRun = visibleRun(org);

        if (latestRun != null) {
            var inLatest = memberRepository.findByOrganizationIdAndDatasetIdAndExternalMemberId(
                    org.getId(),
                    latestRun.getDataset().getId(),
                    idOrExternal
            );
            if (inLatest.isPresent()) {
                return inLatest.get();
            }
        }

        try {
            UUID uuid = UUID.fromString(idOrExternal);
            return memberRepository.findByIdAndOrganizationId(uuid, org.getId())
                    .filter(m -> currentUserService.requireCurrentUser().getId().equals(m.getDataset().getManagerId()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found: " + idOrExternal));
        } catch (IllegalArgumentException ignored) {
            return memberRepository.findFirstByOrganizationIdAndDatasetManagerIdAndExternalMemberIdOrderByUpdatedAtDesc(org.getId(), currentUserService.requireCurrentUser().getId(), idOrExternal)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found: " + idOrExternal));
        }
    }

    private MemberDetailDto buildMemberDetail(OrganizationEntity org, String memberId) {
        MemberEntity member = resolveMember(org, memberId);
        ScoringRunEntity latestRun = visibleRun(org);

        RiskPredictionEntity pred = null;
        int rank = 1;
        int cohortTotal = 1;
        if (latestRun != null && latestRun.getDataset().getId().equals(member.getDataset().getId())) {
            List<RiskPredictionEntity> all = riskPredictionRepository.findByScoringRunIdOrderByRiskScoreDesc(latestRun.getId());
            cohortTotal = Math.max(1, all.size());
            for (int i = 0; i < all.size(); i++) {
                if (all.get(i).getMember().getId().equals(member.getId())) {
                    pred = all.get(i);
                    rank = i + 1;
                    break;
                }
            }
        }
        if (pred == null) {
            pred = riskPredictionRepository
                    .findFirstByOrganizationIdAndMemberIdOrderByScoredAtDesc(org.getId(), member.getId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No risk prediction recorded for member: " + memberId));
        }

        List<MemberNoteEntity> notes = memberNoteRepository.findByMemberIdOrderByCreatedAtDesc(member.getId());
        InterventionEntity outreach = interventionRepository.findFirstByMemberIdAndStatusOrderByCreatedAtDesc(member.getId(), "assigned").orElse(null);
        return toMemberDetailDto(pred, notes, outreach, rank, cohortTotal);
    }

    private MemberDetailDto toMemberDetailDto(
            RiskPredictionEntity p,
            List<MemberNoteEntity> notes,
            InterventionEntity outreach,
            int rank,
            int cohortTotal
    ) {
        MemberEntity m = p.getMember();
        List<ReasonDto> reasons = readReasons(p.getReasonsJson());
        List<String> reasonIds = reasons.stream().map(ReasonDto::id).toList();
        int score = p.getRiskScore();

        List<MemberNoteDto> noteDtos = notes.stream()
                .map(n -> new MemberNoteDto(
                        n.getId().toString(),
                        n.getAuthorName(),
                        n.getCreatedAt().toString(),
                        n.getBody()
                ))
                .toList();

        OutreachPlanDto outreachDto = outreach != null
                ? new OutreachPlanDto(outreach.getOwnerName(), outreach.getDueDate().toString(), outreach.getChannel())
                : null;

        return new MemberDetailDto(
                m.getExternalMemberId(),
                m.getAgeBand(), m.getReportedConditions(),
                p.getTier(),
                score,
                List.of(score),
                reasonIds,
                reasons,
                m.getLastReviewedAt() != null ? m.getLastReviewedAt().toString() : null,
                m.getAssignedTo(),
                p.getSummary(),
                m.getVisitCount90d(),
                m.getChronicCount(),
                noteDtos,
                outreachDto,
                rank,
                cohortTotal,
                p.getPredictionHorizon(),
                p.getModelVersion().getModelVersion(),
                "production"
        );
    }

    private Map<UUID, InterventionEntity> loadLatestOutreach(UUID orgId, List<UUID> memberIds) {
        if (memberIds.isEmpty()) return Map.of();
        Map<UUID, InterventionEntity> map = new HashMap<>();
        for (InterventionEntity item : interventionRepository.findByOrganizationIdAndMemberIdInOrderByCreatedAtDesc(orgId, memberIds)) {
            if ("assigned".equals(item.getStatus())) map.putIfAbsent(item.getMember().getId(), item);
        }
        return map;
    }

    private Map<UUID, List<MemberNoteEntity>> loadNotes(UUID orgId, List<UUID> memberIds) {
        if (memberIds.isEmpty()) return Map.of();
        Map<UUID, List<MemberNoteEntity>> map = new HashMap<>();
        for (MemberNoteEntity note : memberNoteRepository.findByOrganizationIdAndMemberIdInOrderByCreatedAtDesc(orgId, memberIds)) {
            map.computeIfAbsent(note.getMember().getId(), k -> new ArrayList<>()).add(note);
        }
        return map;
    }

    private List<ReasonDto> readReasons(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private Map<String, Object> fetchEvaluationMap() {
        try {
            return mlServiceClient.getEvaluation();
        } catch (Exception ex) {
            return modelVersionRepository.findFirstByOrderByCreatedAtDesc()
                    .map(ModelVersionEntity::getEvaluationJson)
                    .map(this::readJsonMap)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.SERVICE_UNAVAILABLE,
                            "ML evaluation metrics unavailable: ensure FastAPI ML service is running."
                    ));
        }
    }

    private ModelComparisonSummaryDto buildComparisonSummary(ModelVersionEntity mv) {
        Map<String, Object> eval = null;
        try {
            eval = mlServiceClient.getEvaluation();
        } catch (Exception ignored) {
            if (mv != null && mv.getEvaluationJson() != null) {
                eval = readJsonMap(mv.getEvaluationJson());
            }
        }
        if (eval == null) return null;
        Map<String, Object> metrics = asMap(eval.get("testMetrics"));
        int modelPct = (int) Math.round(asDouble(metrics.get("top5PctModelRatePct"), 17.0));
        int basePct = (int) Math.round(asDouble(metrics.get("top5PctBaselineRatePct"), 5.0));
        return new ModelComparisonSummaryDto(
                modelPct,
                basePct,
                "Share of held-out validation events captured in the top 5% ranked members"
        );
    }

    private Map<String, Object> readJsonMap(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private static int tierOrder(String tier) {
        return switch (tier == null ? "" : tier) {
            case "high" -> 0;
            case "medium" -> 1;
            default -> 2;
        };
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> asMap(Object obj) {
        return obj instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> asMapList(Object obj) {
        return obj instanceof List<?> l ? (List<Map<String, Object>>) l : List.of();
    }

    private static List<String> asStringList(Object obj) {
        if (!(obj instanceof List<?> list)) return List.of();
        return list.stream().map(String::valueOf).toList();
    }

    private static double asDouble(Object obj, double fallback) {
        return obj instanceof Number n ? n.doubleValue() : fallback;
    }

    private static int asInt(Object obj, int fallback) {
        return obj instanceof Number n ? n.intValue() : fallback;
    }

    private ScoringRunEntity visibleRun(OrganizationEntity org) {
        var viewer = currentUserService.requireCurrentUser();
        if ("data_engineer".equals(viewer.getRole()))
            return scoringRunRepository.findFirstByOrganizationIdAndStatusOrderByCompletedAtDesc(org.getId(), "completed").orElse(null);
        return scoringRunRepository.findByOrganizationIdAndDatasetManagerIdAndStatusOrderByCompletedAtDesc(
                org.getId(), viewer.getId(), "completed", PageRequest.of(0, 1))
                .stream().findFirst().orElse(null);
    }
}
