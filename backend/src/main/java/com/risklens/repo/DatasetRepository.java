package com.risklens.repo;

import com.risklens.domain.DatasetEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DatasetRepository extends JpaRepository<DatasetEntity, UUID> {
    interface QualityProjection {
        UUID getId();
        String getName();
        java.time.Instant getCreatedAt();
        String getStatus();
        int getRowCount();
        int getValidRowCount();
        int getQuarantinedRowCount();
        double getMissingCellPct();
        int getDuplicateMemberIds();
        int getInvalidDates();
    }
    List<DatasetEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<DatasetEntity> findFirstByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<DatasetEntity> findFirstByOrganizationIdAndStatusOrderByCreatedAtDesc(UUID organizationId, String status);
    Optional<DatasetEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<DatasetEntity> findByDatasetCodeAndOrganizationId(String datasetCode, UUID organizationId);
    long countByOrganizationId(UUID organizationId);
    List<QualityProjection> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId, Pageable pageable);
}
