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
}
