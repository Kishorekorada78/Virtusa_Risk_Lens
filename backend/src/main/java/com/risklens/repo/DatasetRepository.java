package com.risklens.repo;

import com.risklens.domain.DatasetEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DatasetRepository extends JpaRepository<DatasetEntity, UUID> {
    List<DatasetEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<DatasetEntity> findFirstByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    Optional<DatasetEntity> findFirstByOrganizationIdAndStatusOrderByCreatedAtDesc(UUID organizationId, String status);
    Optional<DatasetEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<DatasetEntity> findByDatasetCodeAndOrganizationId(String datasetCode, UUID organizationId);
    long countByOrganizationId(UUID organizationId);
}
