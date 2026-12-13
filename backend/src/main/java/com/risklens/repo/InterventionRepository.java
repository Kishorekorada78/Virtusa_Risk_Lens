package com.risklens.repo;

import com.risklens.domain.InterventionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterventionRepository extends JpaRepository<InterventionEntity, UUID> {
    Optional<InterventionEntity> findFirstByMemberIdOrderByCreatedAtDesc(UUID memberId);
    List<InterventionEntity> findByOrganizationIdAndMemberIdInOrderByCreatedAtDesc(UUID organizationId, List<UUID> memberIds);
    long countByOrganizationIdAndMemberIdIn(UUID organizationId, List<UUID> memberIds);
}
