package com.risklens.repo;

import com.risklens.domain.ModelVersionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ModelVersionRepository extends JpaRepository<ModelVersionEntity, UUID> {
    Optional<ModelVersionEntity> findByModelVersion(String modelVersion);
    Optional<ModelVersionEntity> findFirstByOrderByCreatedAtDesc();
}
