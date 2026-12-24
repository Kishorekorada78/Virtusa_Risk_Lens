package com.risklens.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.ml.MlServiceClient;
import com.risklens.repo.ColumnMappingRepository;
import com.risklens.repo.DatasetRepository;
import com.risklens.repo.MappingValueRuleRepository;
import com.risklens.repo.ValidationIssueRepository;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class DatasetServicePreviewTest {
    @Test
    void registrationReusesPreviewValidation() {
        var ml = mock(MlServiceClient.class);
        var current = mock(CurrentUserService.class);
        var user = new UserEntity();
        user.setId(UUID.randomUUID());
        var org = new OrganizationEntity();
        org.setId(UUID.randomUUID());
        user.setOrganization(org);
        when(current.requireCurrentUser()).thenReturn(user);
        when(ml.suggestMappings(anyList())).thenReturn(
                new MlServiceClient.MlMappingSuggestResponse(List.of(), List.of(), List.of()));
        when(ml.validateRowsSummary(anyList(), anyMap())).thenReturn(
                new MlServiceClient.MlValidateResponse(true, List.of(),
                        new MlServiceClient.MlQualityMetrics(1, 1, 1, 0, 0, 0, 0, List.of("a")),
                        List.of(), List.of(), List.of()));
        var cache = new DatasetAnalysisCache();
        try {
            var service = new DatasetService(new CsvParserService(), ml, current, mock(AuditService.class),
                    mock(DatasetRepository.class), mock(ColumnMappingRepository.class),
                    mock(MappingValueRuleRepository.class), mock(ValidationIssueRepository.class), new ObjectMapper(), cache);
            var file = new MockMultipartFile("file", "sample.csv", "text/csv", "a\n1\n".getBytes());
            service.validateCsv(file);
            service.uploadDataset(file, "Sample", null, null, null, java.util.UUID.randomUUID());
            verify(ml, times(1)).suggestMappings(anyList());
            verify(ml, times(1)).validateRowsSummary(anyList(), anyMap());
        } finally {
            cache.close();
        }
    }
}
