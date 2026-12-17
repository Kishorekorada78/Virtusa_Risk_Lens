package com.risklens.repo;

import com.risklens.domain.ValidationIssueEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ValidationIssueRepository extends JpaRepository<ValidationIssueEntity, UUID> {
    List<ValidationIssueEntity> findByDatasetIdOrderByRowNumberAsc(UUID datasetId);
    @Modifying
    @Query("delete from ValidationIssueEntity i where i.dataset.id = :datasetId")
    void deleteByDatasetId(@Param("datasetId") UUID datasetId);
}
