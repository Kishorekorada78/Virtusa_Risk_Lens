package com.risklens.web;

import com.risklens.domain.UserEntity;
import com.risklens.repo.UserRepository;
import com.risklens.service.CurrentUserService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/access-requests")
@PreAuthorize("hasRole('DATA_ENGINEER')")
public class AccessRequestController {
    private final JdbcTemplate jdbc;
    private final CurrentUserService currentUser;
    private final UserRepository users;

    public AccessRequestController(JdbcTemplate jdbc, CurrentUserService currentUser, UserRepository users) {
        this.jdbc = jdbc;
        this.currentUser = currentUser;
        this.users = users;
    }

    @GetMapping
    public List<Map<String, Object>> listPending() {
        UUID orgId = currentUser.requireCurrentOrg().getId();
        return jdbc.queryForList("""
                SELECT id, full_name AS \"fullName\", email, created_at AS \"createdAt\"
                FROM care_manager_access_requests
                WHERE organization_id = ? AND status = 'pending'
                ORDER BY created_at ASC
                """, orgId);
    }

    @PostMapping("/{id}/{decision}")
    @Transactional
    public Map<String, String> decide(@PathVariable UUID id, @PathVariable String decision, @RequestParam(required=false) Integer ward) {
        if (!decision.equals("approve") && !decision.equals("reject")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose approve or reject.");
        }
        UserEntity reviewer = currentUser.requireCurrentUser();
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT full_name, email, password_hash FROM care_manager_access_requests
                WHERE id = ? AND organization_id = ? AND status = 'pending' FOR UPDATE
                """, id, reviewer.getOrganization().getId());
        if (rows.size() != 1) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pending request not found.");
        Map<String, Object> row = rows.get(0);
        if (decision.equals("approve")) {
            UserEntity approved = new UserEntity();
            approved.setId(UUID.randomUUID());
            approved.setOrganization(reviewer.getOrganization());
            approved.setEmail((String) row.get("email"));
            approved.setFullName((String) row.get("full_name"));
            approved.setPasswordHash((String) row.get("password_hash"));
            approved.setRole("care_manager");
            approved.setEnabled(true);
            approved.setCreatedAt(java.time.Instant.now());
            if (ward == null || ward < 1 || ward > 9999)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a ward number from 1 to 9999.");
            approved.setWard(ward);
            try {
                users.saveAndFlush(approved);
            } catch (org.springframework.dao.DataIntegrityViolationException ex) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ward or email already assigned. Check both before approving.");
            }
        }
        jdbc.update("""
                UPDATE care_manager_access_requests SET status = ?, reviewed_by = ?, reviewed_at = NOW(), password_hash = NULL
                WHERE id = ? AND organization_id = ?
                """, decision.equals("approve") ? "approved" : "rejected", reviewer.getId(), id, reviewer.getOrganization().getId());
        return Map.of("status", decision.equals("approve") ? "approved" : "rejected");
    }

    public record Ward(int ward, String name, UUID id) {}

    @GetMapping("/wards")
    @Transactional(readOnly = true)
    public List<Ward> wards() {
        return users.findByOrganizationIdAndRoleOrderByFullNameAsc(currentUser.requireCurrentOrg().getId(), "care_manager")
                .stream().filter(u -> u.isEnabled() && u.getWard() != null)
                .map(u -> new Ward(u.getWard(), u.getFullName(), u.getId()))
                .sorted(java.util.Comparator.comparingInt(Ward::ward)).toList();
    }
}
