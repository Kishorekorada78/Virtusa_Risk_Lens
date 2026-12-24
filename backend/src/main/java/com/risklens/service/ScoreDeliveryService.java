package com.risklens.service;

import com.risklens.domain.UserEntity;
import com.risklens.repo.ScoringRunRepository;
import com.risklens.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ScoreDeliveryService {
    private final CurrentUserService current;
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final ScoringRunRepository runs;
    private final WorkspaceInsightsService insights;

    public ScoreDeliveryService(CurrentUserService current, JdbcTemplate jdbc, UserRepository users,
                                ScoringRunRepository runs, WorkspaceInsightsService insights) {
        this.current = current;
        this.jdbc = jdbc;
        this.users = users;
        this.runs = runs;
        this.insights = insights;
    }

    public record Manager(UUID id, String name, String email, String organization, boolean sent) {}
    public record Delivery(UUID id, String dataset, String filename, String sender, Instant sentAt,
                           int scored, boolean opened) {}

    private UserEntity active(String role) {
        var user = current.requireCurrentUser();
        if (!user.isEnabled() || !role.equals(user.getRole()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account unavailable.");
        return user;
    }

    public List<Manager> managers(UUID runId) {
        var org = active("data_engineer").getOrganization();
        var managerId = runs.findById(runId).filter(r -> org.getId().equals(r.getOrganization().getId()))
                .map(r -> r.getDataset().getManagerId()).orElseThrow(this::missing);
        var sent = jdbc.queryForList("SELECT recipient_id FROM score_deliveries WHERE organization_id=? AND run_id=?",
                UUID.class, org.getId(), runId);
        return users.findByOrganizationIdAndRoleOrderByFullNameAsc(org.getId(), "care_manager").stream()
                .filter(u -> u.isEnabled() && managerId.equals(u.getId()))
                .map(u -> new Manager(u.getId(), u.getFullName(), u.getEmail(), org.getName(), sent.contains(u.getId())))
                .toList();
    }

    @Transactional
    public void send(UUID runId, UUID recipientId) {
        var sender = active("data_engineer");
        int inserted = jdbc.update("""
                INSERT INTO score_deliveries (id, organization_id, run_id, sender_id, recipient_id)
                SELECT ?, r.organization_id, r.id, ?, u.id FROM scoring_runs r
                JOIN datasets d ON d.id=r.dataset_id AND d.organization_id=r.organization_id
                JOIN users u ON u.organization_id = r.organization_id AND u.id=d.manager_id
                WHERE r.id = ? AND r.organization_id = ? AND r.status = 'completed' AND r.scored_count > 0
                  AND u.id = ? AND u.role = 'care_manager' AND u.enabled
                ON CONFLICT (run_id, recipient_id) DO NOTHING
                """, UUID.randomUUID(), sender.getId(), runId, sender.getOrganization().getId(), recipientId);
        if (inserted != 1) throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Already sent or the score run or Care Manager is unavailable. Refresh and check the recipient.");
    }

    public List<Delivery> inbox() {
        var user = active("care_manager");
        return jdbc.query("""
                SELECT s.id, d.name, d.original_filename, u.full_name, s.sent_at, r.scored_count, s.opened_at
                FROM score_deliveries s
                JOIN users u ON u.id=s.sender_id
                JOIN scoring_runs r ON r.id=s.run_id AND r.organization_id=s.organization_id
                JOIN datasets d ON d.id=r.dataset_id AND d.organization_id=s.organization_id
                WHERE s.organization_id=? AND s.recipient_id=? AND d.manager_id=s.recipient_id AND r.status='completed'
                ORDER BY s.sent_at DESC
                """, (rs, i) -> new Delivery(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getTimestamp(5).toInstant(), rs.getInt(6), rs.getTimestamp(7) != null),
                user.getOrganization().getId(), user.getId());
    }

    @Transactional
    public WorkspaceInsightsService.DatasetScores open(UUID id) {
        var user = active("care_manager");
        var org = user.getOrganization().getId();
        var ids = jdbc.queryForList("""
                UPDATE score_deliveries SET opened_at=COALESCE(opened_at, NOW())
                WHERE id=? AND organization_id=? AND recipient_id=? RETURNING run_id
                """, UUID.class, id, org, user.getId());
        if (ids.isEmpty()) throw missing();
        var run = runs.findById(ids.get(0)).filter(r -> "completed".equals(r.getStatus())
                && user.getId().equals(r.getDataset().getManagerId()) && org.equals(r.getOrganization().getId()) && org.equals(r.getDataset().getOrganization().getId()))
                .orElseThrow(this::missing);
        return insights.scoresForRun(run.getDataset().getId(), run);
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Score delivery unavailable.");
    }
}
