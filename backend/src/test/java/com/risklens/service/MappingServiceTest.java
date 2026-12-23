package com.risklens.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.config.RiskLensProperties;
import com.risklens.domain.ColumnMappingEntity;
import com.risklens.domain.DatasetEntity;
import com.risklens.domain.MemberEntity;
import com.risklens.domain.ModelVersionEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.dto.ApiDtos.MappingProgressDto;
import com.risklens.dto.ApiDtos.PipelineStateDto;
import com.risklens.dto.ApiDtos.UpdateMappingFieldRequest;
import com.risklens.ml.MlServiceClient;
import com.risklens.ml.MlServiceClient.MlMemberPrediction;
import com.risklens.ml.MlServiceClient.MlPredictBatchResponse;
import com.risklens.ml.MlServiceClient.MlQualityMetrics;
import com.risklens.ml.MlServiceClient.MlReasonContribution;
import com.risklens.ml.MlServiceClient.MlValidateResponse;
import com.risklens.repo.ColumnMappingRepository;
import com.risklens.repo.DatasetRepository;
import com.risklens.repo.MappingValueRuleRepository;
import com.risklens.repo.MemberRepository;
import com.risklens.repo.ModelVersionRepository;
import com.risklens.repo.RiskPredictionRepository;
import com.risklens.repo.ScoringRunRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MappingServiceTest {

    @Mock private CurrentUserService currentUserService;
    @Mock private DatasetService datasetService;
    @Mock private WorklistService worklistService;
    @Mock private AuditService auditService;
    @Mock private MlServiceClient mlServiceClient;
    @Mock private DatasetRepository datasetRepository;
    @Mock private ColumnMappingRepository columnMappingRepository;
    @Mock private MappingValueRuleRepository valueRuleRepository;
    @Mock private MemberRepository memberRepository;
    @Mock private ModelVersionRepository modelVersionRepository;
    @Mock private ScoringRunRepository scoringRunRepository;
    @Mock private RiskPredictionRepository riskPredictionRepository;

    private MappingService mappingService;
    private OrganizationEntity org;
    private UserEntity user;
    private DatasetEntity dataset;

    @BeforeEach
    void setUp() {
        RiskLensProperties props = new RiskLensProperties();
        mappingService = new MappingService(
                currentUserService,
                datasetService,
                worklistService,
                auditService,
                mlServiceClient,
                props,
                datasetRepository,
                columnMappingRepository,
                valueRuleRepository,
                memberRepository,
                modelVersionRepository,
                scoringRunRepository,
                riskPredictionRepository,
                new ObjectMapper()
        );

        org = new OrganizationEntity();
        org.setId(UUID.randomUUID());
        org.setName("Demo Plan");
        org.setSlug("demo-plan");
        org.setWeeklyCapacity(12);
        org.setCreatedAt(Instant.now());

        user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setOrganization(org);
        user.setEmail("engineer@risklens.local");
        user.setFullName("Maya Patel");
        user.setRole("data_engineer");

        dataset = new DatasetEntity();
        dataset.setId(UUID.randomUUID());
        dataset.setOrganization(org);
        dataset.setDatasetCode("ds-0001");
        dataset.setName("customer_a.csv");
        dataset.setStatus("uploaded");
        dataset.setCreatedAt(Instant.now());
    }

    @Test
    void computeProgressRequiresAllNineCanonicalFields() {
        List<ColumnMappingEntity> mappings = new ArrayList<>();
        for (String target : MappingService.REQUIRED_TARGETS) {
            ColumnMappingEntity m = new ColumnMappingEntity();
            m.setId(UUID.randomUUID());
            m.setTargetField(target);
            m.setApproved(true);
            mappings.add(m);
        }
        MappingProgressDto full = mappingService.computeProgress(mappings);
        assertTrue(full.allApproved());
        assertEquals(9, full.approvedRequired());
        assertEquals(9, full.totalRequired());

        mappings.get(0).setApproved(false);
        MappingProgressDto partial = mappingService.computeProgress(mappings);
        assertFalse(partial.allApproved());
        assertEquals(8, partial.approvedRequired());
    }

    @Test
    void approveMappingAndScoreRejectsWhenRequiredFieldUnapproved() {
        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(datasetService.resolveDataset(org.getId(), null)).thenReturn(dataset);

        ColumnMappingEntity unapproved = new ColumnMappingEntity();
        unapproved.setId(UUID.randomUUID());
        unapproved.setTargetField("member_id");
        unapproved.setApproved(false);
        when(columnMappingRepository.findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId()))
                .thenReturn(List.of(unapproved));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> mappingService.approveMappingAndScore(null)
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void updateMappingFieldRejectsDuplicateTarget() {
        UUID firstId = UUID.randomUUID();
        UUID secondId = UUID.randomUUID();
        ColumnMappingEntity first = new ColumnMappingEntity();
        first.setId(firstId);
        first.setDataset(dataset);
        first.setSourceColumn("sub_id");
        first.setTargetField("unmapped");

        ColumnMappingEntity second = new ColumnMappingEntity();
        second.setId(secondId);
        second.setDataset(dataset);
        second.setSourceColumn("member_id");
        second.setTargetField("member_id");

        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(columnMappingRepository.findByIdAndDatasetOrganizationId(firstId, org.getId()))
                .thenReturn(Optional.of(first));
        when(columnMappingRepository.findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId()))
                .thenReturn(List.of(first, second));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> mappingService.updateMappingField(firstId.toString(), new UpdateMappingFieldRequest("member_id", false))
        );
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void approveMappingAndScorePersistsPredictionsWhenAllApproved() {
        List<ColumnMappingEntity> approvedMappings = new ArrayList<>();
        for (String target : MappingService.REQUIRED_TARGETS) {
            ColumnMappingEntity m = new ColumnMappingEntity();
            m.setId(UUID.randomUUID());
            m.setDataset(dataset);
            m.setSourceColumn(target);
            m.setTargetField(target);
            m.setRequired(true);
            m.setApproved(true);
            approvedMappings.add(m);
        }

        when(currentUserService.requireCurrentUser()).thenReturn(user);
        when(datasetService.resolveDataset(org.getId(), "ds-0001")).thenReturn(dataset);
        when(columnMappingRepository.findByDatasetIdOrderByRequiredDescSourceColumnAsc(dataset.getId()))
                .thenReturn(approvedMappings);
        when(valueRuleRepository.findByDatasetIdOrderByFieldNameAscSourceValueAsc(dataset.getId()))
                .thenReturn(List.of());
        when(datasetService.readRawRows(dataset)).thenReturn(List.of(Map.of("member_id", "MBR-001")));

        MlValidateResponse valResp = new MlValidateResponse(
                true,
                List.of(),
                new MlQualityMetrics(1, 9, 1, 0, 0.0, 0, 0, List.of("member_id")),
                List.of(),
                List.of(Map.of("member_id", "MBR-001")),
                List.of()
        );
        when(mlServiceClient.validateRows(anyList(), any(), any())).thenReturn(valResp);
        when(mlServiceClient.getModelInfo()).thenReturn(Map.of(
                "modelName", "RiskLens LogReg",
                "modelVersion", "risklens-logreg-v1.0-synthetic",
                "predictionHorizon", "365 days"
        ));
        when(mlServiceClient.getEvaluation()).thenReturn(Map.of("testMetrics", Map.of("rocAuc", 0.74)));

        ModelVersionEntity mv = new ModelVersionEntity();
        mv.setId(UUID.randomUUID());
        mv.setModelVersion("risklens-logreg-v1.0-synthetic");
        when(modelVersionRepository.findByModelVersion("risklens-logreg-v1.0-synthetic")).thenReturn(Optional.of(mv));
        when(modelVersionRepository.save(any())).thenReturn(mv);

        MlMemberPrediction pred = new MlMemberPrediction(
                "MBR-001",
                "65-74",
                0.78,
                78,
                "high",
                List.of(new MlReasonContribution("r1", "Prior admissions", "up", 0.4, "2 prior admissions")),
                "High synthetic risk",
                2,
                3
        );
        when(mlServiceClient.predictBatch(anyList(), eq(65), eq(40)))
                .thenReturn(new MlPredictBatchResponse(
                        "RiskLens LogReg",
                        "risklens-logreg-v1.0-synthetic",
                        "365 days",
                        Map.of("high", 65, "medium", 40),
                        1,
                        List.of(pred)
                ));

        when(memberRepository.findByOrganizationIdAndDatasetId(org.getId(), dataset.getId()))
                .thenReturn(List.of());
        when(memberRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(worklistService.getPipeline()).thenReturn(new PipelineStateDto(List.of(), Instant.now().toString(), "customer_a.csv", "production"));

        when(scoringRunRepository.deliverToWard(any(), any(), any(), any())).thenReturn(1);
        PipelineStateDto state = mappingService.approveMappingAndScore("ds-0001");
        assertEquals("customer_a.csv", state.datasetName());
        assertEquals("scored", dataset.getStatus());
        verify(memberRepository).saveAll(anyList());
        verify(riskPredictionRepository).saveAll(anyList());
        verify(scoringRunRepository, atLeastOnce()).save(argThat(run -> "completed".equals(run.getStatus())));
    }

    @Test
    void displaysOnlyReportedConditionsAndHandlesMissingType() {
        var mapping = java.util.Map.of("diabetes", "dm", "hypertension", "bp");
        assertEquals("Type 1 diabetes", MappingService.reportedConditions(java.util.Map.of("dm","1","diabetes_type","T1"),mapping));
        assertEquals("Type 2 diabetes, High blood pressure", MappingService.reportedConditions(
                java.util.Map.of("dm","1","diabetes_type","T2","bp","1"),mapping));
        assertEquals("Diabetes (type unspecified)", MappingService.reportedConditions(java.util.Map.of("dm","1"),mapping));
        assertEquals("Check diabetes details", MappingService.reportedConditions(java.util.Map.of("dm","0","diabetes_type","T2"),mapping));
    }
}
