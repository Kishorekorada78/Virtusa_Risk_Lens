package com.risklens.repo;

import com.risklens.domain.AuditEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AuditEventRepository extends JpaRepository<AuditEventEntity, UUID> {
    List<AuditEventEntity> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
    long countByOrganizationId(UUID organizationId);

    List<AuditEventEntity> findByOrganizationIdAndActorIdOrderByCreatedAtDesc(UUID organizationId, UUID actorId);
}
