package com.risklens.repo;

import com.risklens.domain.MemberEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MemberRepository extends JpaRepository<MemberEntity, UUID> {
    Optional<MemberEntity> findByOrganizationIdAndDatasetIdAndExternalMemberId(
            UUID organizationId,
            UUID datasetId,
            String externalMemberId
    );

    Optional<MemberEntity> findFirstByOrganizationIdAndExternalMemberIdOrderByUpdatedAtDesc(
            UUID organizationId,
            String externalMemberId
    );

    Optional<MemberEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<MemberEntity> findByOrganizationIdAndDatasetId(UUID organizationId, UUID datasetId);

    Optional<MemberEntity> findFirstByOrganizationIdAndDatasetManagerIdAndExternalMemberIdOrderByUpdatedAtDesc(
            UUID organizationId, UUID managerId, String externalId);
}
