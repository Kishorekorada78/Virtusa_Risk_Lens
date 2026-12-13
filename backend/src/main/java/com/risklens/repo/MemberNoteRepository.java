package com.risklens.repo;

import com.risklens.domain.MemberNoteEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MemberNoteRepository extends JpaRepository<MemberNoteEntity, UUID> {
    List<MemberNoteEntity> findByMemberIdOrderByCreatedAtDesc(UUID memberId);
    List<MemberNoteEntity> findByOrganizationIdAndMemberIdInOrderByCreatedAtDesc(UUID organizationId, List<UUID> memberIds);
}
