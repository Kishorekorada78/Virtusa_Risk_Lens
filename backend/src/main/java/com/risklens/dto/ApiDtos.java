package com.risklens.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

public final class ApiDtos {

    private ApiDtos() {
    }

    public record ApiErrorDto(
            String message,
            String code,
            int status,
            Map<String, String> fieldErrors,
            Object details
    ) {
    }

    public record AuthUserDto(
            String name,
            String email,
            String role,
            String org
    ) {
    }

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Password is required")
            String password,

            Boolean keepSignedIn,
            String role
    ) {
        public LoginRequest(String email, String password) {
            this(email, password, Boolean.TRUE, null);
        }
    }

    public record RegisterRequest(
            @NotBlank(message = "Full name is required")
            String fullName,

            @NotBlank(message = "Email is required")
            @Email(message = "Enter a valid email address")
            String email,

            @NotBlank(message = "Organisation is required")
            String organisation,

            @NotBlank(message = "Password is required")
            @Size(min = 8, message = "Password must be at least 8 characters")
            String password,

            String role,
            String invitationCode
    ) {
    }

    public record ModelProvenanceDto(
            String modelName,
            String modelVersion,
            String predictionHorizon,
            String scoredAt,
            String cohortLabel,
            String dataSource
    ) {
    }

    public record ReasonDto(
            String id,
            String label,
            String direction,
            double weight,
            String detail
    ) {
    }

    public record MemberNoteDto(
            String id,
            String author,
            String createdAt,
            String body
    ) {
    }

    public record OutreachPlanDto(
            @NotBlank(message = "Owner is required")
            String owner,

            @NotBlank(message = "Due date is required")
            String dueDate,

            @NotBlank(message = "Channel is required")
            @Pattern(regexp = "phone|visit", message = "Channel must be phone or visit")
            String channel
    ) {
    }

    public record MemberDetailDto(
            String id,
            String ageBand,
            String reportedConditions,
            String tier,
            int riskScore,
            List<Integer> scoreTrend,
            List<String> reasonIds,
            List<ReasonDto> reasons,
            String lastReviewedAt,
            String assignedTo,
            String summary,
            int visitCount90d,
            int chronicCount,
            List<MemberNoteDto> notes,
            OutreachPlanDto outreach,
            Integer rank,
            Integer cohortTotal,
            String predictionHorizon,
            String modelVersion,
            String dataSource
    ) {
    }

    public record MemberPreviewDto(
            String id,
            String ageBand,
            String reportedConditions,
            String tier,
            int riskScore,
            List<Integer> scoreTrend,
            List<String> reasonIds,
            List<ReasonDto> reasons,
            String lastReviewedAt,
            String assignedTo,
            String summary,
            int visitCount90d,
            int chronicCount
    ) {
    }

    public record DatasetQualitySummaryDto(
            int rowCount,
            int columnCount,
            double missingCellPct,
            int duplicateMemberIds,
            int invalidDates,
            String dateRangeLabel,
            List<String> columnsDetected
    ) {
    }

    public record DatasetSummaryDto(
            String id,
            String name,
            int rows,
            int sizeKb,
            String uploadedAt,
            String customer,
            String description,
            String effectiveDate,
            DatasetQualitySummaryDto quality,
            String dataSource,
            String status,
            int validRows,
            int quarantinedRows
    ) {
    }

    public record ValidationCheckDto(
            String id,
            String label,
            boolean passed,
            String detail
    ) {
    }

    public record ValidationIssueDto(
            int rowNumber,
            String memberId,
            String field,
            String code,
            String severity,
            String message
    ) {
    }

    public record DatasetValidationResultDto(
            String fileName,
            int sizeKb,
            int rows,
            List<ValidationCheckDto> checks,
            DatasetQualitySummaryDto quality,
            boolean allPassed,
            String dataSource,
            List<Map<String, String>> preview,
            List<ValidationIssueDto> issues,
            int issueCount
    ) {
    }

    public record DatasetUploadResultDto(
            DatasetSummaryDto dataset,
            List<ValidationCheckDto> checks,
            DatasetQualitySummaryDto quality,
            String dataSource,
            List<Map<String, String>> preview,
            int issuesCount
    ) {
    }

    public record MappingFieldDto(
            String id,
            String source,
            String target,
            String description,
            double confidence,
            boolean required,
            boolean approved,
            List<String> targetOptions
    ) {
    }

    public record MappingProgressDto(
            int approvedRequired,
            int totalRequired,
            boolean allApproved
    ) {
    }

    public record ValueRuleDto(
            String id,
            String field,
            String sourceValue,
            String targetValue,
            boolean editable
    ) {
    }

    public record MappingResponseDto(
            List<MappingFieldDto> fields,
            MappingProgressDto progress,
            List<String> targetOptions,
            List<ValueRuleDto> valueRules,
            DatasetSummaryDto dataset,
            String dataSource
    ) {
    }

    public record UpdateMappingFieldRequest(
            String target,
            Boolean approved
    ) {
    }

    public record ApproveFieldRequest(
            @NotNull(message = "approved flag is required")
            Boolean approved
    ) {
    }

    public record UpdateValueRuleRequest(
            @NotBlank(message = "targetValue is required")
            String targetValue
    ) {
    }

    public record PipelineStepDto(
            String id,
            String label,
            String status,
            String caption
    ) {
    }

    public record PipelineStateDto(
            List<PipelineStepDto> steps,
            String updatedAt,
            String datasetName,
            String dataSource
    ) {
    }

    public record StatCardDto(
            String id,
            String label,
            double value,
            Integer decimals,
            String trendCaption,
            List<Double> spark
    ) {
    }

    public record EvidencePointDto(
            int n,
            int model,
            int baseline
    ) {
    }

    public record CalibrationPointDto(
            String quintile,
            double predicted,
            double observed
    ) {
    }

    public record EvidenceReportDto(
            List<StatCardDto> stats,
            List<EvidencePointDto> caughtCurve,
            List<CalibrationPointDto> calibration,
            int pilotN,
            int eventsTotal,
            List<String> measuredNote,
            ModelProvenanceDto modelProvenance,
            String dataSource
    ) {
    }

    public record AuditEntryDto(
            String id,
            String action,
            String title,
            String actor,
            String actorRole,
            String at,
            String detail
    ) {
    }

    public record ApprovalFeedItemDto(
            String id,
            String label,
            String actor,
            String at
    ) {
    }

    public record CapacityDto(
            int value,
            int due,
            String unit
    ) {
    }

    public record ModelComparisonSummaryDto(
            int modelPct,
            int baselinePct,
            String caption
    ) {
    }

    public record HomeStatsDto(
            List<StatCardDto> stats,
            List<MemberPreviewDto> worklistPreview,
            String focusMemberId,
            List<ApprovalFeedItemDto> approvals,
            CapacityDto capacity,
            ModelComparisonSummaryDto modelComparison,
            ModelProvenanceDto modelProvenance,
            String dataSource
    ) {
    }

    public record PagedDto<T>(
            List<T> items,
            long total,
            int page,
            int pageCount
    ) {
    }

    public record AddNoteRequest(
            @NotBlank(message = "Note body is required")
            String body
    ) {
    }

    public record CapacityUpdateRequest(
            @NotNull(message = "Capacity value is required")
            @Min(value = 1, message = "Capacity must be at least 1")
            @Max(value = 500, message = "Capacity must be at most 500")
            Integer value
    ) {
    }

    public record ScoringRunSummaryDto(
            String id,
            String datasetId,
            String modelVersion,
            String status,
            int scoredCount,
            int quarantinedCount,
            int highThreshold,
            int mediumThreshold,
            String startedAt,
            String completedAt,
            String errorMessage
    ) {
    }
}
