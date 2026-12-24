package com.risklens.repo;

import com.risklens.domain.InterventionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InterventionRepository extends JpaRepository<InterventionEntity, UUID> {
    Optional<InterventionEntity> findFirstByMemberIdOrderByCreatedAtDesc(UUID memberId);
    List<InterventionEntity> findByOrganizationIdAndMemberIdInOrderByCreatedAtDesc(UUID organizationId, List<UUID> memberIds);
    long countByOrganizationIdAndMemberIdIn(UUID organizationId, List<UUID> memberIds);
    @EntityGraph(attributePaths = {"member"})
    List<InterventionEntity> findByOrganizationIdAndMemberDatasetManagerIdAndStatusOrderByDueDateAscCreatedAtDesc(UUID organizationId, UUID managerId, String status, Pageable pageable);
    Optional<InterventionEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
    Optional<InterventionEntity> findFirstByMemberIdAndStatusOrderByCreatedAtDesc(UUID memberId, String status);
    @Query("select count(distinct i.member.id) from InterventionEntity i where i.organization.id = :org and i.member.id in :members and i.status = 'assigned'")
    long countAssignedMembers(@Param("org") UUID org, @Param("members") List<UUID> members);
}
