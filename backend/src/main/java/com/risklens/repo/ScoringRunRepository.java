package com.risklens.repo;

import com.risklens.domain.ScoringRunEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScoringRunRepository extends JpaRepository<ScoringRunEntity, UUID> {
    Optional<ScoringRunEntity> findFirstByOrganizationIdAndStatusOrderByCompletedAtDesc(UUID organizationId, String status);
    Optional<ScoringRunEntity> findFirstByOrganizationIdOrderByStartedAtDesc(UUID organizationId);
    Optional<ScoringRunEntity> findFirstByDatasetIdAndStatusOrderByCompletedAtDesc(UUID datasetId, String status);
    List<ScoringRunEntity> findByOrganizationIdOrderByStartedAtDesc(UUID organizationId);
    List<ScoringRunEntity> findByOrganizationIdAndStatusOrderByCompletedAtDesc(UUID organizationId, String status, Pageable pageable);

    List<ScoringRunEntity> findByOrganizationIdAndDatasetManagerIdAndStatusOrderByCompletedAtDesc(
            UUID organizationId, UUID managerId, String status, Pageable page);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query(value = """
        INSERT INTO score_deliveries(id, organization_id, run_id, sender_id, recipient_id)
        SELECT ?1, r.organization_id, r.id, ?2, u.id FROM scoring_runs r
        JOIN datasets d ON d.id=r.dataset_id AND d.organization_id=r.organization_id
        JOIN users u ON u.id=d.manager_id AND u.organization_id=r.organization_id
        WHERE r.id=?3 AND r.organization_id=?4 AND r.status='completed'
          AND u.enabled AND u.role='care_manager' AND u.ward IS NOT NULL
        """, nativeQuery = true)
    int deliverToWard(UUID delivery, UUID sender, UUID run, UUID organization);
}
