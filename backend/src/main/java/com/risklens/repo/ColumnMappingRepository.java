package com.risklens.repo;

import com.risklens.domain.ColumnMappingEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ColumnMappingRepository extends JpaRepository<ColumnMappingEntity, UUID> {
    List<ColumnMappingEntity> findByDatasetIdOrderByRequiredDescSourceColumnAsc(UUID datasetId);
    Optional<ColumnMappingEntity> findByIdAndDatasetOrganizationId(UUID id, UUID organizationId);

    @EntityGraph(attributePaths = {"approvedBy"})
    List<ColumnMappingEntity> findTop6ByDatasetOrganizationIdAndApprovedTrueOrderByApprovedAtDesc(UUID organizationId);
}
