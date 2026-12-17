package com.risklens.repo;

import com.risklens.domain.AlertReadEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AlertReadRepository extends JpaRepository<AlertReadEntity, UUID> {
    List<AlertReadEntity> findByOrganizationIdAndUserId(UUID organizationId, UUID userId);
    boolean existsByIdAndOrganizationIdAndUserId(UUID id, UUID organizationId, UUID userId);
}
