package com.risklens.web;

import com.risklens.service.ResearchWorkflowService;
import com.risklens.service.ResearchWorkflowService.*;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/research-workflow")
@PreAuthorize("hasAnyRole('CARE_MANAGER', 'DATA_ENGINEER')")
public class ResearchWorkflowController {
    private final ResearchWorkflowService service;
    public ResearchWorkflowController(ResearchWorkflowService service) { this.service = service; }

    @PostMapping(value = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public Preview preview(@RequestParam("file") MultipartFile file) { return service.preview(file); }

    @PostMapping(value = "/runs", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('DATA_ENGINEER')")
    public Run score(@RequestParam("file") MultipartFile file, @RequestParam("modelId") String modelId,
                     @RequestParam("mapping") String mapping, @RequestParam("confirmed") boolean confirmed, @RequestParam("managerId") UUID managerId) {
        return service.score(file, modelId, mapping, confirmed, managerId);
    }

    @GetMapping("/runs")
    public List<Run> runs() { return service.runs(); }

    @GetMapping("/runs/{id}")
    public RunDetail detail(@PathVariable UUID id) { return service.detail(id); }

    @PostMapping("/estimates/{id}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public void review(@PathVariable UUID id) { service.review(id); }

    @PostMapping("/runs/{id}/review-all")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public java.util.Map<String, Integer> reviewAll(@PathVariable UUID id) {
        return java.util.Map.of("reviewedCount", service.reviewAll(id));
    }
}
