package com.risklens.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.ColumnMappingEntity;
import com.risklens.domain.DatasetEntity;
import com.risklens.domain.MappingValueRuleEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.domain.ValidationIssueEntity;
import com.risklens.dto.ApiDtos.DatasetQualitySummaryDto;
import com.risklens.dto.ApiDtos.DatasetSummaryDto;
import com.risklens.dto.ApiDtos.DatasetUploadResultDto;
import com.risklens.dto.ApiDtos.DatasetValidationResultDto;
import com.risklens.dto.ApiDtos.ValidationCheckDto;
import com.risklens.dto.ApiDtos.ValidationIssueDto;
import com.risklens.ml.MlServiceClient;
import com.risklens.ml.MlServiceClient.MlMappingSuggestResponse;
import com.risklens.ml.MlServiceClient.MlMappingSuggestion;
import com.risklens.ml.MlServiceClient.MlValidateResponse;
import com.risklens.repo.ColumnMappingRepository;
import com.risklens.repo.DatasetRepository;
import com.risklens.repo.MappingValueRuleRepository;
import com.risklens.repo.ValidationIssueRepository;
import com.risklens.service.CsvParserService.CsvValidationException;
import com.risklens.service.CsvParserService.ParsedCsv;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class DatasetService {

    private final CsvParserService csvParserService;
    private final MlServiceClient mlServiceClient;
    private final CurrentUserService currentUserService;
    private final AuditService auditService;
    private final DatasetRepository datasetRepository;
    private final ColumnMappingRepository columnMappingRepository;
    private final MappingValueRuleRepository valueRuleRepository;
    private final ValidationIssueRepository validationIssueRepository;
    private final ObjectMapper objectMapper;
    private final DatasetAnalysisCache analysisCache;

    public DatasetService(
            CsvParserService csvParserService,
            MlServiceClient mlServiceClient,
            CurrentUserService currentUserService,
            AuditService auditService,
            DatasetRepository datasetRepository,
            ColumnMappingRepository columnMappingRepository,
            MappingValueRuleRepository valueRuleRepository,
            ValidationIssueRepository validationIssueRepository,
            ObjectMapper objectMapper,
            DatasetAnalysisCache analysisCache
    ) {
        this.csvParserService = csvParserService;
        this.mlServiceClient = mlServiceClient;
        this.currentUserService = currentUserService;
        this.auditService = auditService;
        this.datasetRepository = datasetRepository;
        this.columnMappingRepository = columnMappingRepository;
        this.valueRuleRepository = valueRuleRepository;
        this.validationIssueRepository = validationIssueRepository;
        this.objectMapper = objectMapper;
        this.analysisCache = analysisCache;
    }

    public DatasetValidationResultDto validateCsv(MultipartFile file) {
        UserEntity user = currentUserService.requireCurrentUser();
        try {
            ParsedCsv parsed = csvParserService.parse(file);
            var key = analysisCache.key(user.getId(), file);
            var analysis = analyze(parsed, key);
            analysisCache.put(key, analysis);
            MlValidateResponse mlVal = analysis.validation();

            List<ValidationCheckDto> checks = buildValidationChecks(parsed, mlVal);
            DatasetQualitySummaryDto quality = toQualityDto(mlVal, parsed.headers());
            List<ValidationIssueDto> issues = toIssueDtos(mlVal);
            List<Map<String, String>> preview = parsed.rows().stream().limit(5).toList();
            boolean allPassed = mlVal.allPassed() && checks.stream().allMatch(ValidationCheckDto::passed);

            return new DatasetValidationResultDto(
                    parsed.safeFilename(),
                    parsed.sizeKb(),
                    parsed.rows().size(),
                    checks,
                    quality,
                    allPassed,
                    "production",
                    preview,
                    issues,
                    mlVal.issues().size()
            );
        } catch (CsvValidationException ex) {
            String safeName = CsvParserService.sanitizeFilename(file != null ? file.getOriginalFilename() : "upload.csv");
            int sizeKb = file != null ? (int) Math.round(file.getSize() / 1024.0) : 0;
            List<ValidationCheckDto> checks = List.of(
                    new ValidationCheckDto("chk-parse", "CSV structure & header check", false, ex.getMessage())
            );
            DatasetQualitySummaryDto quality = new DatasetQualitySummaryDto(0, 0, 0.0, 0, 0, "None", List.of());
            List<ValidationIssueDto> issues = List.of(
                    new ValidationIssueDto(0, null, "_file", ex.getCode(), "error", ex.getMessage())
            );
            return new DatasetValidationResultDto(
                    safeName,
                    sizeKb,
                    0,
                    checks,
                    quality,
                    false,
                    "production",
                    List.of(),
                    issues,
                    issues.size()
            );
        }
    }

    @Transactional
    public DatasetUploadResultDto uploadDataset(
            MultipartFile file,
            String name,
            String customer,
            String description,
            String effectiveDate, UUID managerId
    ) {
        UserEntity user = currentUserService.requireCurrentUser();
        OrganizationEntity org = user.getOrganization();

        ParsedCsv parsed;
        try {
            parsed = csvParserService.parse(file);
        } catch (CsvValidationException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
        }

        var cacheKey = analysisCache.key(user.getId(), file);
        var analysis = analyze(parsed, cacheKey);
        MlMappingSuggestResponse suggested = analysis.suggestions();
        MlValidateResponse mlVal = analysis.validation();
        Map<String, String> targetToSource = buildTargetToSourceMap(suggested.suggestions());

        List<ValidationCheckDto> checks = buildValidationChecks(parsed, mlVal);
        if (!mlVal.allPassed() || !checks.stream().allMatch(ValidationCheckDto::passed)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Correct the file errors and run validation again before registering this dataset.");
        }
        DatasetQualitySummaryDto quality = toQualityDto(mlVal, parsed.headers());
        List<ValidationIssueDto> issues = toIssueDtos(mlVal);

        DatasetEntity dataset = new DatasetEntity();
        dataset.setId(UUID.randomUUID());
        dataset.setOrganization(org);
        dataset.setUploadedBy(user);
        long seq = datasetRepository.countByOrganizationId(org.getId()) + 1;
        dataset.setDatasetCode(String.format("ds-%04d", seq));
        dataset.setName(name != null && !name.isBlank() ? name.trim() : parsed.safeFilename());
        dataset.setOriginalFilename(parsed.safeFilename());
        dataset.setCustomerName(customer != null && !customer.isBlank() ? customer.trim() : null);
        currentUserService.checkManager(managerId);
        dataset.setManagerId(managerId);
        dataset.setDescription(description != null && !description.isBlank() ? description.trim() : null);
        if (effectiveDate != null && !effectiveDate.isBlank()) {
            try {
                dataset.setEffectiveDate(LocalDate.parse(effectiveDate.trim()));
            } catch (Exception ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid effectiveDate (expected YYYY-MM-DD).");
            }
        }
        dataset.setRowCount(parsed.rows().size());
        dataset.setColumnCount(parsed.headers().size());
        dataset.setSizeKb(parsed.sizeKb());
        dataset.setValidRowCount(mlVal.quality().validRowCount());
        dataset.setQuarantinedRowCount(mlVal.quality().quarantinedRowCount());
        dataset.setMissingCellPct(mlVal.quality().missingCellPct());
        dataset.setDuplicateMemberIds(mlVal.quality().duplicateMemberIds());
        dataset.setInvalidDates(mlVal.quality().invalidDates());
        dataset.setColumnsJson(writeJson(parsed.headers()));
        dataset.setRawRowsJson(writeJson(parsed.rows()));
        dataset.setValidationChecksJson(writeJson(checks));
        dataset.setStatus("uploaded");
        dataset.setCreatedAt(Instant.now());
        datasetRepository.save(dataset);

        // Auto-confirm only exact canonical headers and curated synonyms. Fuzzy matches,
        // unknown columns, and ambiguous duplicate targets stay pending for review.
        List<ColumnMappingEntity> mappingEntities = new ArrayList<>();
        int autoConfirmedMappings = 0;
        for (MlMappingSuggestion s : suggested.suggestions()) {
            ColumnMappingEntity entity = new ColumnMappingEntity();
            entity.setId(UUID.randomUUID());
            entity.setDataset(dataset);
            entity.setSourceColumn(s.source());
            String assignedTarget = s.target();
            if (!"unmapped".equals(assignedTarget)
                    && !s.source().equals(targetToSource.get(assignedTarget))) {
                entity.setDescription(targetToSource.containsKey(assignedTarget)
                        ? "Another column matches this field more closely. Excluded from scoring."
                        : "Multiple columns match this field equally. Choose one for review.");
                assignedTarget = "unmapped";
                entity.setTargetLabel("Unmapped (ignore)");
                entity.setConfidence(0.0);
                entity.setMatchMethod("unmapped");
                entity.setRequired(false);
            } else {
                entity.setTargetLabel(s.targetLabel());
                entity.setDescription(s.description());
                entity.setConfidence(s.confidence());
                entity.setMatchMethod(s.matchMethod());
                entity.setRequired(s.required());
            }
            entity.setTargetField(assignedTarget);
            boolean autoConfirmed = !"unmapped".equals(assignedTarget)
                    && s.confidence() >= 0.94
                    && ("exact".equals(s.matchMethod()) || "synonym".equals(s.matchMethod()));
            entity.setApproved(autoConfirmed);
            // Leave approvedBy empty for automatic matches. This avoids attributing a
            // system decision to the Data Engineer as if they had confirmed it manually.
            entity.setApprovedBy(null);
            entity.setApprovedAt(autoConfirmed ? Instant.now() : null);
            if (autoConfirmed) autoConfirmedMappings++;
            mappingEntities.add(entity);
        }
        columnMappingRepository.saveAll(mappingEntities);

        // Persist encounter_type value rules discovered in the dataset
        String encounterSourceCol = targetToSource.get("encounter_type");
        if (encounterSourceCol != null) {
            Set<String> distinctEncounters = new LinkedHashSet<>();
            for (Map<String, String> row : parsed.rows()) {
                String rawVal = row.get(encounterSourceCol);
                if (rawVal != null && !rawVal.isBlank()) {
                    distinctEncounters.add(rawVal.trim());
                }
            }
            List<MappingValueRuleEntity> rules = new ArrayList<>();
            for (String srcVal : distinctEncounters) {
                MappingValueRuleEntity rule = new MappingValueRuleEntity();
                rule.setId(UUID.randomUUID());
                rule.setDataset(dataset);
                rule.setFieldName("encounter_type");
                rule.setSourceValue(srcVal);
                String mappedVal = defaultEncounterTarget(srcVal);
                rule.setTargetValue(mappedVal);
                rule.setEditable("UNMAPPED".equals(mappedVal) || !isKnownEncounter(srcVal));
                rules.add(rule);
            }
            valueRuleRepository.saveAll(rules);
        }

        // Persist validation issues
        persistValidationIssues(dataset, mlVal.issues());

        auditService.record(
                org,
                user,
                "dataset",
                "Uploaded " + dataset.getName(),
                String.format(
                        Locale.US,
                        "Dataset %s (%s): %d rows, %d valid, %d quarantined, %d exact or known column matches auto-confirmed.",
                        dataset.getDatasetCode(),
                        dataset.getOriginalFilename(),
                        dataset.getRowCount(),
                        dataset.getValidRowCount(),
                        dataset.getQuarantinedRowCount(),
                        autoConfirmedMappings
                )
        );

        List<Map<String, String>> preview = parsed.rows().stream().limit(5).toList();
        analysisCache.remove(cacheKey);
        return new DatasetUploadResultDto(
                toSummaryDto(dataset),
                checks,
                quality,
                "production",
                preview,
                issues.size()
        );
    }

    @Transactional(readOnly = true)
    public DatasetSummaryDto getCurrentDataset() {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        return datasetRepository.findFirstByOrganizationIdOrderByCreatedAtDesc(org.getId())
                .map(this::toSummaryDto)
                .orElse(null);
    }

    @Transactional(readOnly = true)
    public List<DatasetSummaryDto> listDatasets() {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        return datasetRepository.findByOrganizationIdOrderByCreatedAtDesc(org.getId()).stream()
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public DatasetSummaryDto getDatasetByIdOrCode(String idOrCode) {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        DatasetEntity ds = resolveDataset(org.getId(), idOrCode);
        return toSummaryDto(ds);
    }

    @Transactional(readOnly = true)
    public List<ValidationIssueDto> getDatasetIssues(String idOrCode) {
        OrganizationEntity org = currentUserService.requireCurrentOrg();
        DatasetEntity ds = resolveDataset(org.getId(), idOrCode);
        return validationIssueRepository.findByDatasetIdOrderByRowNumberAsc(ds.getId()).stream()
                .map(it -> new ValidationIssueDto(
                        it.getRowNumber(),
                        it.getMemberExternalId(),
                        it.getFieldName(),
                        it.getIssueCode(),
                        it.getSeverity(),
                        it.getMessage()
                ))
                .toList();
    }

    public DatasetEntity resolveDataset(UUID orgId, String idOrCode) {
        if (idOrCode == null || idOrCode.isBlank()) {
            return datasetRepository.findFirstByOrganizationIdOrderByCreatedAtDesc(orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No dataset uploaded yet."));
        }
        try {
            UUID uuid = UUID.fromString(idOrCode);
            return datasetRepository.findByIdAndOrganizationId(uuid, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Dataset not found: " + idOrCode));
        } catch (IllegalArgumentException ignored) {
            return datasetRepository.findByDatasetCodeAndOrganizationId(idOrCode, orgId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Dataset not found: " + idOrCode));
        }
    }

    public void persistValidationIssues(
            DatasetEntity dataset,
            List<MlServiceClient.MlValidationIssue> mlIssues
    ) {
        validationIssueRepository.deleteByDatasetId(dataset.getId());
        if (mlIssues == null || mlIssues.isEmpty()) {
            return;
        }
        List<ValidationIssueEntity> entities = new ArrayList<>(mlIssues.size());
        Instant now = Instant.now();
        for (MlServiceClient.MlValidationIssue issue : mlIssues) {
            ValidationIssueEntity entity = new ValidationIssueEntity();
            entity.setId(UUID.randomUUID());
            entity.setDataset(dataset);
            entity.setRowNumber(issue.rowNumber());
            entity.setMemberExternalId(issue.memberId());
            entity.setFieldName(issue.field());
            entity.setIssueCode(issue.code());
            entity.setSeverity(issue.severity() != null ? issue.severity() : "error");
            entity.setMessage(issue.message());
            // The original row is already stored once in the dataset's raw_rows_json.
            entity.setCreatedAt(now);
            entities.add(entity);
        }
        validationIssueRepository.saveAll(entities);
    }

    private DatasetAnalysisCache.Analysis analyze(ParsedCsv parsed, DatasetAnalysisCache.Key key) {
        var cached = analysisCache.get(key);
        if (cached != null) return cached;
        MlMappingSuggestResponse suggestions = mlServiceClient.suggestMappings(parsed.headers());
        var mappings = buildTargetToSourceMap(suggestions.suggestions());
        MlValidateResponse validation = mlServiceClient.validateRowsSummary(parsed.rows(), mappings);
        // Also discard row copies when talking to an older ML service version.
        var summary = new MlValidateResponse(validation.allPassed(), validation.checks(), validation.quality(),
                validation.issues(), List.of(), List.of());
        return new DatasetAnalysisCache.Analysis(suggestions, summary);
    }

    public DatasetSummaryDto toSummaryDto(DatasetEntity ds) {
        List<String> columns = readColumns(ds.getColumnsJson());
        DatasetQualitySummaryDto quality = new DatasetQualitySummaryDto(
                ds.getRowCount(),
                ds.getColumnCount(),
                ds.getMissingCellPct(),
                ds.getDuplicateMemberIds(),
                ds.getInvalidDates(),
                ds.getEffectiveDate() != null ? "As of " + ds.getEffectiveDate() : "Extract snapshot",
                columns
        );
        return new DatasetSummaryDto(
                ds.getDatasetCode(),
                ds.getName(),
                ds.getRowCount(),
                ds.getSizeKb(),
                ds.getCreatedAt().toString(),
                ds.getCustomerName(),
                ds.getDescription(),
                ds.getEffectiveDate() != null ? ds.getEffectiveDate().toString() : null,
                quality,
                "production",
                ds.getStatus(),
                ds.getValidRowCount(),
                ds.getQuarantinedRowCount()
        );
    }

    public List<Map<String, String>> readRawRows(DatasetEntity ds) {
        try {
            return objectMapper.readValue(ds.getRawRowsJson(), new TypeReference<>() {});
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to deserialize raw dataset rows", ex);
        }
    }

    public List<String> readColumns(String columnsJson) {
        try {
            return objectMapper.readValue(columnsJson, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception ex) {
            throw new IllegalStateException("JSON serialization failure", ex);
        }
    }

    // Validation, encounter rules and saved mappings must agree regardless of CSV order.
    static Map<String, String> buildTargetToSourceMap(List<MlMappingSuggestion> suggestions) {
        Map<String, Integer> ranks = new LinkedHashMap<>();
        Map<String, String> winners = new LinkedHashMap<>();
        for (MlMappingSuggestion s : suggestions) {
            String target = s.target();
            if (target == null || "unmapped".equals(target)) continue;
            int rank = "exact".equals(s.matchMethod()) ? 3 : "synonym".equals(s.matchMethod()) ? 2 : 1;
            int best = ranks.getOrDefault(target, 0);
            if (rank > best) {
                ranks.put(target, rank);
                winners.put(target, s.source());
            } else if (rank == best) {
                // A tied best match needs a human choice. Weaker guesses cannot break the tie.
                winners.remove(target);
            }
        }
        return winners;
    }

    private static List<ValidationCheckDto> buildValidationChecks(ParsedCsv parsed, MlValidateResponse mlVal) {
        List<ValidationCheckDto> list = new ArrayList<>();
        list.add(new ValidationCheckDto(
                "chk-headers",
                "Safe filename & unique headers",
                true,
                "Parsed " + parsed.safeFilename() + " (" + parsed.headers().size() + " unique columns)."
        ));
        for (MlServiceClient.MlValidationCheck c : mlVal.checks()) {
            list.add(new ValidationCheckDto(c.id(), c.label(), c.passed(), c.detail()));
        }
        return list;
    }

    private static DatasetQualitySummaryDto toQualityDto(MlValidateResponse mlVal, List<String> headers) {
        MlServiceClient.MlQualityMetrics q = mlVal.quality();
        return new DatasetQualitySummaryDto(
                q.rowCount(),
                q.columnCount(),
                q.missingCellPct(),
                q.duplicateMemberIds(),
                q.invalidDates(),
                "Uploaded CSV extract",
                headers
        );
    }

    private static List<ValidationIssueDto> toIssueDtos(MlValidateResponse mlVal) {
        return mlVal.issues().stream()
                .limit(15)
                .map(it -> new ValidationIssueDto(
                        it.rowNumber(),
                        it.memberId(),
                        it.field(),
                        it.code(),
                        it.severity(),
                        it.message()
                ))
                .toList();
    }

    private static boolean isKnownEncounter(String raw) {
        String low = raw.trim().toLowerCase(Locale.ROOT);
        return low.equals("inpatient") || low.equals("emergency") || low.equals("ed")
                || low.equals("outpatient") || low.equals("none");
    }

    private static String defaultEncounterTarget(String raw) {
        String low = raw.trim().toLowerCase(Locale.ROOT);
        return switch (low) {
            case "inpatient" -> "INPATIENT";
            case "emergency", "ed" -> "ED";
            case "outpatient" -> "OUTPATIENT";
            case "none" -> "NONE";
            default -> "UNMAPPED";
        };
    }
}
