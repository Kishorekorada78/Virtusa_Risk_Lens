package com.risklens.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.config.RiskLensProperties;
import com.risklens.domain.ColumnMappingEntity;
import com.risklens.domain.DatasetEntity;
import com.risklens.domain.MappingValueRuleEntity;
import com.risklens.domain.MemberEntity;
import com.risklens.domain.ModelVersionEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.RiskPredictionEntity;
import com.risklens.domain.ScoringRunEntity;
import com.risklens.domain.UserEntity;
import com.risklens.dto.ApiDtos.DatasetSummaryDto;
import com.risklens.dto.ApiDtos.MappingFieldDto;
import com.risklens.dto.ApiDtos.MappingProgressDto;
import com.risklens.dto.ApiDtos.MappingResponseDto;
import com.risklens.dto.ApiDtos.PipelineStateDto;
import com.risklens.dto.ApiDtos.ScoringRunSummaryDto;
import com.risklens.dto.ApiDtos.UpdateMappingFieldRequest;
import com.risklens.dto.ApiDtos.ValueRuleDto;
import com.risklens.ml.MlServiceClient;
import com.risklens.ml.MlServiceClient.MlMemberPrediction;
import com.risklens.ml.MlServiceClient.MlPredictBatchResponse;
import com.risklens.ml.MlServiceClient.MlValidateResponse;
import com.risklens.repo.ColumnMappingRepository;
import com.risklens.repo.DatasetRepository;
import com.risklens.repo.MappingValueRuleRepository;
import com.risklens.repo.MemberRepository;
import com.risklens.repo.ModelVersionRepository;
import com.risklens.repo.RiskPredictionRepository;
import com.risklens.repo.ScoringRunRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class MappingService {

    public static final Set<String> REQUIRED_TARGETS = Set.of(
            "member_id",
            "age",
            "previous_admissions_12m",
            "ed_visits_90d",
            "outpatient_visits_12m",
            "chronic_condition_count",
            "diabetes",
            "hypertension",
            "medication_adherence"
    );

    public static final List<String> TARGET_OPTIONS = List.of(
            "member_id",
            "age",
            "previous_admissions_12m",
            "ed_visits_90d",
            "outpatient_visits_12m",
            "chronic_condition_count",
            "diabetes",
            "hypertension",
            "medication_adherence",
            "healthcare_access_barrier",
            "hba1c_last",
            "encounter_type",
            "snapshot_date",
            "unmapped"
    );

    private final CurrentUserService currentUserService;
    private final DatasetService datasetService;
    private final WorklistService worklistService;
    private final AuditService auditService;
    private final MlServiceClient mlServiceClient;
    private final RiskLensProperties properties;
    private final DatasetRepository datasetRepository;
    private final ColumnMappingRepository columnMappingRepository;
    private final MappingValueRuleRepository valueRuleRepository;
    private final MemberRepository memberRepository;
    private final ModelVersionRepository modelVersionRepository;
    private final ScoringRunRepository scoringRunRepository;
    private final RiskPredictionRepository riskPredictionRepository;
    private final ObjectMapper objectMapper;

    public MappingService(
            CurrentUserService currentUserService,
            DatasetService datasetService,
            WorklistService worklistService,
            AuditService auditService,
            MlServiceClient mlServiceClient,
            RiskLensProperties properties,
            DatasetRepository datasetRepository,
            ColumnMappingRepository columnMappingRepository,
            MappingValueRuleRepository valueRuleRepository,
            MemberRepository memberRepository,
            ModelVersionRepository modelVersionRepository,
            ScoringRunRepository scoringRunRepository,
            RiskPredictionRepository riskPredictionRepository,
            ObjectMapper objectMapper
    ) {
        this.currentUserService = currentUserService;
        this.datasetService = datasetService;
        this.worklistService = worklistService;
        this.auditService = auditService;
        this.mlServiceClient = mlServiceClient;
        this.properties = properties;
        this.datasetRepository = datasetRepository;
        this.columnMappingRepository = columnMappingRepository;
        this.valueRuleRepository = valueRuleRepository;
        this.memberRepository = memberRepository;
        this.modelVersionRepository = modelVersionRepository;
        this.scoringRunRepository = scoringRunRepository;
        this.riskPredictionRepository = riskPredictionRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public MappingResponseDto getMapping(String datasetIdOrCode) {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        DatasetEntity dataset = (datasetIdOrCode == null || datasetIdOrCode.isBlank())
                ? datasetRepository.findFirstByOrganizationIdOrderByCreatedAtDesc(org.getId()).orElse(null)
                : datasetService.resolveDataset(org.getId(), datasetIdOrCode);

        if (dataset == null) {
            return new MappingResponseDto(
                    List.of(),
                    new MappingProgressDto(0, REQUIRED_TARGETS.size(), false),
                    TARGET_OPTIONS,
                    List.of(),
                    null,
                    "production"
            );
        }

        return buildMappingResponse(dataset);
    }

    @Transactional
    public MappingResponseDto updateMappingField(String fieldId, UpdateMappingFieldRequest request) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        UUID mappingUuid = parseUuid(fieldId, "Invalid mapping field ID.");

        ColumnMappingEntity mapping = columnMappingRepository.findByIdAndDatasetOrganizationId(mappingUuid, org.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mapping field not found."));

        DatasetEntity dataset = mapping.getDataset();
        List<ColumnMappingEntity> allMappings = columnMappingRepository
                .findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId());

        if (request.target() != null && !request.target().isBlank()) {
            String nextTarget = request.target().trim();
            if (!TARGET_OPTIONS.contains(nextTarget)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported canonical target: " + nextTarget);
            }
            if (!"unmapped".equals(nextTarget)) {
                for (ColumnMappingEntity other : allMappings) {
                    if (!other.getId().equals(mapping.getId()) && nextTarget.equals(other.getTargetField())) {
                        throw new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Canonical field '" + nextTarget + "' is already mapped from column '" + other.getSourceColumn() + "'."
                        );
                    }
                }
            }
            mapping.setTargetField(nextTarget);
            mapping.setTargetLabel("unmapped".equals(nextTarget) ? "Unmapped (ignore)" : nextTarget);
            mapping.setRequired(REQUIRED_TARGETS.contains(nextTarget));
            mapping.setApproved(Boolean.TRUE.equals(request.approved()));
            mapping.setApprovedBy(mapping.isApproved() ? user : null);
            mapping.setApprovedAt(mapping.isApproved() ? Instant.now() : null);

            auditService.record(
                    org,
                    user,
                    "mapping",
                    "Updated mapping " + mapping.getSourceColumn() + " → " + nextTarget,
                    "Dataset " + dataset.getDatasetCode() + ": source column '" + mapping.getSourceColumn() + "' mapped to '" + nextTarget + "'."
            );
        } else if (request.approved() != null) {
            applyApproval(mapping, request.approved(), user, org, dataset);
        }

        columnMappingRepository.save(mapping);
        return buildMappingResponse(dataset);
    }

    @Transactional
    public MappingResponseDto approveMappingField(String fieldId, boolean approved) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        UUID mappingUuid = parseUuid(fieldId, "Invalid mapping field ID.");

        ColumnMappingEntity mapping = columnMappingRepository.findByIdAndDatasetOrganizationId(mappingUuid, org.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mapping field not found."));

        applyApproval(mapping, approved, user, org, mapping.getDataset());
        columnMappingRepository.save(mapping);
        return buildMappingResponse(mapping.getDataset());
    }

    @Transactional
    public MappingResponseDto updateValueRule(String ruleId, String targetValue) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        UUID ruleUuid = parseUuid(ruleId, "Invalid value rule ID.");

        MappingValueRuleEntity rule = valueRuleRepository.findByIdAndDatasetOrganizationId(ruleUuid, org.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Value rule not found."));

        String normalized = targetValue.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("INPATIENT", "ED", "OUTPATIENT", "NONE").contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported encounter target value: " + targetValue);
        }
        rule.setTargetValue(normalized);
        valueRuleRepository.save(rule);

        auditService.record(
                org,
                user,
                "mapping",
                "Updated value rule " + rule.getSourceValue() + " → " + normalized,
                "Dataset " + rule.getDataset().getDatasetCode() + ": encounter_type '" + rule.getSourceValue() + "' mapped to '" + normalized + "'."
        );
        return buildMappingResponse(rule.getDataset());
    }

    @Transactional
    public PipelineStateDto approveMappingAndScore(String datasetIdOrCode) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        DatasetEntity dataset = datasetService.resolveDataset(org.getId(), datasetIdOrCode);
        executeScoring(dataset, user, true);
        return worklistService.getPipeline();
    }

    @Transactional
    public ScoringRunSummaryDto scoreDataset(String datasetIdOrCode) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();
        DatasetEntity dataset = datasetService.resolveDataset(org.getId(), datasetIdOrCode);
        ScoringRunEntity run = executeScoring(dataset, user, false);
        return new ScoringRunSummaryDto(
                run.getId().toString(),
                dataset.getDatasetCode(),
                run.getModelVersion().getModelVersion(),
                run.getStatus(),
                run.getScoredCount(),
                run.getQuarantinedCount(),
                run.getHighThreshold(),
                run.getMediumThreshold(),
                run.getStartedAt().toString(),
                run.getCompletedAt() != null ? run.getCompletedAt().toString() : null,
                run.getErrorMessage()
        );
    }

    private ScoringRunEntity executeScoring(DatasetEntity dataset, UserEntity user, boolean markMappingApproved) {
        OrganizationEntity org = user.getOrganization();
        List<ColumnMappingEntity> mappings = columnMappingRepository
                .findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId());

        MappingProgressDto progress = computeProgress(mappings);
        if (!progress.allApproved()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "All " + progress.totalRequired() + " required field mappings must be approved before scoring ("
                            + progress.approvedRequired() + "/" + progress.totalRequired() + " approved)."
            );
        }

        if (markMappingApproved) {
            dataset.setStatus("mapping_approved");
            datasetRepository.save(dataset);
            auditService.record(
                    org,
                    user,
                    "mapping",
                    "Approved mapping for " + dataset.getName(),
                    String.format(
                            Locale.US,
                            "All %d required canonical columns approved on dataset %s.",
                            progress.totalRequired(),
                            dataset.getDatasetCode()
                    )
            );
        }

        Map<String, String> targetToSource = new LinkedHashMap<>();
        for (ColumnMappingEntity m : mappings) {
            if (!"unmapped".equals(m.getTargetField())) {
                targetToSource.put(m.getTargetField(), m.getSourceColumn());
            }
        }

        Map<String, String> encounterRules = new LinkedHashMap<>();
        for (MappingValueRuleEntity r : valueRuleRepository.findByDatasetIdOrderByFieldNameAscSourceValueAsc(dataset.getId())) {
            if ("encounter_type".equals(r.getFieldName())
                    && r.getTargetValue() != null
                    && !r.getTargetValue().isBlank()
                    && !"UNMAPPED".equalsIgnoreCase(r.getTargetValue())) {
                encounterRules.put(r.getSourceValue(), r.getTargetValue());
            }
        }

        List<Map<String, String>> rawRows = datasetService.readRawRows(dataset);
        // Join display-only conditions by record ID. Scoring can skip invalid rows or reorder results.
        Map<String, String> conditionsById = new LinkedHashMap<>();
        for (var row : rawRows) {
            String id = row.get(targetToSource.getOrDefault("member_id", "member_id"));
            if (id != null) conditionsById.putIfAbsent(id.trim(), reportedConditions(row, targetToSource));
        }
        MlValidateResponse validation = mlServiceClient.validateRows(rawRows, targetToSource, encounterRules);

        dataset.setValidRowCount(validation.quality().validRowCount());
        dataset.setQuarantinedRowCount(validation.quality().quarantinedRowCount());
        dataset.setMissingCellPct(validation.quality().missingCellPct());
        dataset.setDuplicateMemberIds(validation.quality().duplicateMemberIds());
        dataset.setInvalidDates(validation.quality().invalidDates());
        datasetService.persistValidationIssues(dataset, validation.issues());

        ModelVersionEntity modelVersion = ensureModelVersion();

        ScoringRunEntity run = new ScoringRunEntity();
        run.setId(UUID.randomUUID());
        run.setOrganization(org);
        run.setDataset(dataset);
        run.setModelVersion(modelVersion);
        run.setTriggeredBy(user);
        run.setStatus("running");
        run.setHighThreshold(properties.getThresholds().getHigh());
        run.setMediumThreshold(properties.getThresholds().getMedium());
        run.setQuarantinedCount(validation.quality().quarantinedRowCount());
        run.setStartedAt(Instant.now());
        scoringRunRepository.save(run);

        if (validation.validRows() == null || validation.validRows().isEmpty()) {
            run.setStatus("failed");
            run.setCompletedAt(Instant.now());
            run.setErrorMessage("Validation quarantined all rows; 0 valid rows available for batch prediction.");
            scoringRunRepository.save(run);
            datasetRepository.save(dataset);
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, run.getErrorMessage());
        }

        MlPredictBatchResponse predictResp = mlServiceClient.predictBatch(
                validation.validRows(),
                run.getHighThreshold(),
                run.getMediumThreshold()
        );

        Instant scoredAt = Instant.now();
        Map<String, MemberEntity> existingMembers = new HashMap<>();
        for (MemberEntity existing : memberRepository.findByOrganizationIdAndDatasetId(org.getId(), dataset.getId())) {
            existingMembers.put(existing.getExternalMemberId(), existing);
        }
        List<MemberEntity> membersToSave = new ArrayList<>(predictResp.predictions().size());
        List<RiskPredictionEntity> predictionsToSave = new ArrayList<>(predictResp.predictions().size());
        for (MlMemberPrediction pred : predictResp.predictions()) {
            MemberEntity member = existingMembers.get(pred.memberId());
            if (member == null) {
                member = new MemberEntity();
                member.setId(UUID.randomUUID());
                member.setOrganization(org);
                member.setDataset(dataset);
                member.setExternalMemberId(pred.memberId());
                member.setCreatedAt(scoredAt);
                existingMembers.put(pred.memberId(), member);
            }
            member.setReportedConditions(conditionsById.get(pred.memberId()));
            member.setAgeBand(pred.ageBand());
            member.setVisitCount90d(pred.visitCount90d());
            member.setChronicCount(pred.chronicCount());
            member.setUpdatedAt(scoredAt);
            membersToSave.add(member);

            RiskPredictionEntity rp = new RiskPredictionEntity();
            rp.setId(UUID.randomUUID());
            rp.setScoringRun(run);
            rp.setOrganization(org);
            rp.setDataset(dataset);
            rp.setMember(member);
            rp.setModelVersion(modelVersion);
            rp.setRiskProbability(pred.riskProbability());
            rp.setRiskScore(pred.riskScore());
            rp.setTier(pred.tier());
            rp.setPredictionHorizon(predictResp.predictionHorizon());
            rp.setReasonsJson(writeJson(pred.reasons()));
            rp.setSummary(pred.summary());
            rp.setScoredAt(scoredAt);
            predictionsToSave.add(rp);
        }
        memberRepository.saveAll(membersToSave);
        riskPredictionRepository.saveAll(predictionsToSave);

        run.setScoredCount(predictionsToSave.size());
        run.setStatus("completed");
        run.setCompletedAt(Instant.now());
        scoringRunRepository.save(run);

        if (!predictionsToSave.isEmpty() &&
                scoringRunRepository.deliverToWard(UUID.randomUUID(), user.getId(), run.getId(), org.getId()) != 1)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The assigned ward is unavailable. Check the Care Manager.");
        dataset.setStatus("scored");
        datasetRepository.save(dataset);

        auditService.record(
                org,
                user,
                "model",
                "Scored " + predictionsToSave.size() + " members (" + dataset.getDatasetCode() + ")",
                String.format(
                        Locale.US,
                        "Scoring run %s completed using %s: %d scored, %d quarantined (high >= %d, medium >= %d).",
                        run.getId().toString().substring(0, 8),
                        modelVersion.getModelVersion(),
                        run.getScoredCount(),
                        run.getQuarantinedCount(),
                        run.getHighThreshold(),
                        run.getMediumThreshold()
                )
        );

        return run;
    }

    private ModelVersionEntity ensureModelVersion() {
        Map<String, Object> info = mlServiceClient.getModelInfo();
        Map<String, Object> evaluation = mlServiceClient.getEvaluation();
        String version = String.valueOf(info.get("modelVersion"));
        return modelVersionRepository.findByModelVersion(version)
                .map(existing -> {
                    existing.setEvaluationJson(writeJson(evaluation));
                    return modelVersionRepository.save(existing);
                })
                .orElseGet(() -> {
                    ModelVersionEntity mv = new ModelVersionEntity();
                    mv.setId(UUID.randomUUID());
                    mv.setModelName(String.valueOf(info.get("modelName")));
                    mv.setModelVersion(version);
                    mv.setPredictionHorizon(String.valueOf(info.get("predictionHorizon")));
                    mv.setDataOrigin(String.valueOf(info.getOrDefault("dataOrigin", "synthetic")));
                    mv.setEvaluationJson(writeJson(evaluation));
                    Object trainedAt = info.get("trainedAt");
                    if (trainedAt != null) {
                        mv.setTrainedAt(Instant.parse(String.valueOf(trainedAt)));
                    }
                    mv.setCreatedAt(Instant.now());
                    return modelVersionRepository.save(mv);
                });
    }

    private void applyApproval(
            ColumnMappingEntity mapping,
            boolean approved,
            UserEntity user,
            OrganizationEntity org,
            DatasetEntity dataset
    ) {
        if (approved && "unmapped".equals(mapping.getTargetField())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Select a canonical target field before approving '" + mapping.getSourceColumn() + "'."
            );
        }
        mapping.setApproved(approved);
        mapping.setApprovedBy(approved ? user : null);
        mapping.setApprovedAt(approved ? Instant.now() : null);

        auditService.record(
                org,
                user,
                "mapping",
                (approved ? "Approved " : "Unapproved ") + mapping.getSourceColumn() + " → " + mapping.getTargetField(),
                "Dataset " + dataset.getDatasetCode() + " column mapping " + (approved ? "approved" : "marked pending") + "."
        );
    }

    private MappingResponseDto buildMappingResponse(DatasetEntity dataset) {
        List<ColumnMappingEntity> entities = columnMappingRepository
                .findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId());
        List<MappingFieldDto> fields = entities.stream()
                .map(e -> new MappingFieldDto(
                        e.getId().toString(),
                        e.getSourceColumn(),
                        e.getTargetField(),
                        e.getDescription(),
                        e.getConfidence(),
                        e.isRequired(),
                        e.isApproved(),
                        TARGET_OPTIONS
                ))
                .toList();

        List<ValueRuleDto> rules = valueRuleRepository
                .findByDatasetIdOrderByFieldNameAscSourceValueAsc(dataset.getId())
                .stream()
                .map(r -> new ValueRuleDto(
                        r.getId().toString(),
                        r.getFieldName(),
                        r.getSourceValue(),
                        r.getTargetValue(),
                        r.isEditable()
                ))
                .toList();

        DatasetSummaryDto datasetDto = datasetService.toSummaryDto(dataset);
        return new MappingResponseDto(
                fields,
                computeProgress(entities),
                TARGET_OPTIONS,
                rules,
                datasetDto,
                "production"
        );
    }

    public MappingProgressDto computeProgress(List<ColumnMappingEntity> mappings) {
        Set<String> approvedTargets = new LinkedHashSet<>();
        for (ColumnMappingEntity m : mappings) {
            if (m.isApproved() && REQUIRED_TARGETS.contains(m.getTargetField())) {
                approvedTargets.add(m.getTargetField());
            }
        }
        int approvedRequired = approvedTargets.size();
        int totalRequired = REQUIRED_TARGETS.size();
        return new MappingProgressDto(approvedRequired, totalRequired, approvedRequired >= totalRequired);
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to serialize JSON", ex);
        }
    }

    private static UUID parseUuid(String raw, String msg) {
        try {
            return UUID.fromString(raw);
        } catch (Exception ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
        }
    }

    static String reportedConditions(Map<String, String> row, Map<String, String> columns) {
        var labels = new java.util.ArrayList<String>();
        var yes = Set.of("1", "1.0", "yes", "true", "y");
        String diabetes = field(row, columns.getOrDefault("diabetes", "diabetes"));
        String type = field(row, "diabetes_type");
        if (yes.contains(diabetes)) {
            labels.add(switch (type) {
                case "t1", "1", "type 1", "type1", "t1dm" -> "Type 1 diabetes";
                case "t2", "2", "type 2", "type2", "t2dm" -> "Type 2 diabetes";
                default -> "Diabetes (type unspecified)";
            });
        } else if (!type.isBlank() && !Set.of("0","none","na","n/a").contains(type)) {
            labels.add("Check diabetes details");
        }
        if (yes.contains(field(row, columns.getOrDefault("hypertension", "hypertension"))))
            labels.add("High blood pressure");
        return labels.isEmpty() ? "No condition listed" : String.join(", ", labels);
    }

    private static String field(Map<String, String> row, String key) {
        String value = row.get(key);
        return value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
    }
}
