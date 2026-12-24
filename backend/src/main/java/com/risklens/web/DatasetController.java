package com.risklens.web;

import com.risklens.dto.ApiDtos.DatasetSummaryDto;
import com.risklens.dto.ApiDtos.DatasetUploadResultDto;
import com.risklens.dto.ApiDtos.DatasetValidationResultDto;
import com.risklens.dto.ApiDtos.ScoringRunSummaryDto;
import com.risklens.dto.ApiDtos.ValidationIssueDto;
import com.risklens.service.DatasetService;
import com.risklens.service.MappingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/datasets")
@PreAuthorize("hasRole('DATA_ENGINEER')")
public class DatasetController {

    private final DatasetService datasetService;
    private final MappingService mappingService;

    public DatasetController(DatasetService datasetService, MappingService mappingService) {
        this.datasetService = datasetService;
        this.mappingService = mappingService;
    }

    @PostMapping(value = "/validate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public DatasetValidationResultDto validate(@RequestParam("file") MultipartFile file) {
        return datasetService.validateCsv(file);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DatasetUploadResultDto> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "name", required = false) String name,
            @RequestParam(value = "customer", required = false) String customer,
            @RequestParam("managerId") java.util.UUID managerId,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "effectiveDate", required = false) String effectiveDate
    ) {
        DatasetUploadResultDto result = datasetService.uploadDataset(file, name, customer, description, effectiveDate, managerId);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping("/current")
    public ResponseEntity<?> current() {
        DatasetSummaryDto summary = datasetService.getCurrentDataset();
        if (summary == null) {
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body("null");
        }
        return ResponseEntity.ok(summary);
    }

    @GetMapping
    public List<DatasetSummaryDto> list() {
        return datasetService.listDatasets();
    }

    @GetMapping("/{id}")
    public DatasetSummaryDto getOne(@PathVariable("id") String id) {
        return datasetService.getDatasetByIdOrCode(id);
    }

    @GetMapping("/{id}/issues")
    public List<ValidationIssueDto> issues(@PathVariable("id") String id) {
        return datasetService.getDatasetIssues(id);
    }

    @PostMapping("/{id}/score")
    public ScoringRunSummaryDto score(@PathVariable("id") String id) {
        return mappingService.scoreDataset(id);
    }
}
