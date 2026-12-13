package com.risklens.repo;

import com.risklens.domain.ValidationIssueEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ValidationIssueRepository extends JpaRepository<ValidationIssueEntity, UUID> {
    List<ValidationIssueEntity> findByDatasetIdOrderByRowNumberAsc(UUID datasetId);
    void deleteByDatasetId(UUID datasetId);
}
