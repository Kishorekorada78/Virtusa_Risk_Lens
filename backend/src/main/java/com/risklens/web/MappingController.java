package com.risklens.web;

import com.risklens.dto.ApiDtos.ApproveFieldRequest;
import com.risklens.dto.ApiDtos.MappingResponseDto;
import com.risklens.dto.ApiDtos.PipelineStateDto;
import com.risklens.dto.ApiDtos.UpdateMappingFieldRequest;
import com.risklens.dto.ApiDtos.UpdateValueRuleRequest;
import com.risklens.service.MappingService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/mapping")
@PreAuthorize("hasRole('DATA_ENGINEER')")
public class MappingController {

    private final MappingService mappingService;

    public MappingController(MappingService mappingService) {
        this.mappingService = mappingService;
    }

    @GetMapping
    public MappingResponseDto getMapping(@RequestParam(value = "datasetId", required = false) String datasetId) {
        return mappingService.getMapping(datasetId);
    }

    @PatchMapping("/{fieldId}")
    public MappingResponseDto updateField(
            @PathVariable("fieldId") String fieldId,
            @RequestBody UpdateMappingFieldRequest request
    ) {
        return mappingService.updateMappingField(fieldId, request);
    }

    @PostMapping("/{fieldId}/approve")
    public MappingResponseDto approveField(
            @PathVariable("fieldId") String fieldId,
            @Valid @RequestBody ApproveFieldRequest request
    ) {
        return mappingService.approveMappingField(fieldId, Boolean.TRUE.equals(request.approved()));
    }

    @PatchMapping("/value-rules/{ruleId}")
    public MappingResponseDto updateValueRule(
            @PathVariable("ruleId") String ruleId,
            @Valid @RequestBody UpdateValueRuleRequest request
    ) {
        return mappingService.updateValueRule(ruleId, request.targetValue());
    }

    @PostMapping("/approve")
    public PipelineStateDto approveAllAndScore(
            @RequestParam(value = "datasetId", required = false) String datasetId
    ) {
        return mappingService.approveMappingAndScore(datasetId);
    }
}
