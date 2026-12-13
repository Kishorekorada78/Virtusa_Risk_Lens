package com.risklens.web;

import com.risklens.dto.ApiDtos.AddNoteRequest;
import com.risklens.dto.ApiDtos.AuditEntryDto;
import com.risklens.dto.ApiDtos.CapacityUpdateRequest;
import com.risklens.dto.ApiDtos.EvidenceReportDto;
import com.risklens.dto.ApiDtos.HomeStatsDto;
import com.risklens.dto.ApiDtos.MemberDetailDto;
import com.risklens.dto.ApiDtos.OutreachPlanDto;
import com.risklens.dto.ApiDtos.PagedDto;
import com.risklens.dto.ApiDtos.PipelineStateDto;
import com.risklens.service.WorklistService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class WorklistController {

    private final WorklistService worklistService;

    public WorklistController(WorklistService worklistService) {
        this.worklistService = worklistService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok", "service", "risklens-backend");
    }

    @GetMapping("/public/evidence")
    public EvidenceReportDto publicEvidence() {
        return worklistService.getPublicEvidence();
    }

    @GetMapping("/home")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public HomeStatsDto home() {
        return worklistService.getHomeStats();
    }

    @GetMapping("/pipeline")
    @PreAuthorize("isAuthenticated()")
    public PipelineStateDto pipeline() {
        return worklistService.getPipeline();
    }

    @GetMapping("/members")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public PagedDto<MemberDetailDto> listMembers(
            @RequestParam(value = "tier", required = false) String tier,
            @RequestParam(value = "status", required = false) String status,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "sort", defaultValue = "score") String sort,
            @RequestParam(value = "page", defaultValue = "1") int page,
            @RequestParam(value = "pageSize", defaultValue = "20") int pageSize
    ) {
        return worklistService.listMembers(tier, status, q, sort, page, pageSize);
    }

    @GetMapping("/members/{id}")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public MemberDetailDto getMember(@PathVariable("id") String id) {
        return worklistService.getMember(id);
    }

    @PostMapping("/members/{id}/review")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public MemberDetailDto markReviewed(@PathVariable("id") String id) {
        return worklistService.markReviewed(id);
    }

    @PostMapping("/members/{id}/outreach")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public MemberDetailDto assignOutreach(
            @PathVariable("id") String id,
            @Valid @RequestBody OutreachPlanDto plan
    ) {
        return worklistService.assignOutreach(id, plan);
    }

    @PostMapping("/members/{id}/notes")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public MemberDetailDto addNote(
            @PathVariable("id") String id,
            @Valid @RequestBody AddNoteRequest request
    ) {
        return worklistService.addNote(id, request.body());
    }

    @GetMapping("/care-managers")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public List<String> careManagers() {
        return worklistService.listCareManagers();
    }

    @GetMapping("/evidence")
    @PreAuthorize("isAuthenticated()")
    public EvidenceReportDto evidence() {
        return worklistService.getEvidence();
    }

    @GetMapping("/audit")
    @PreAuthorize("isAuthenticated()")
    public List<AuditEntryDto> audit() {
        return worklistService.listAudit();
    }

    @PutMapping("/settings/capacity")
    @PreAuthorize("hasRole('CARE_MANAGER')")
    public int setCapacity(@Valid @RequestBody CapacityUpdateRequest request) {
        return worklistService.setCapacity(request.value());
    }
}
