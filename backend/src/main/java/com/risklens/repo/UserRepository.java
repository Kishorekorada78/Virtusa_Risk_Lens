package com.risklens.repo;

import com.risklens.domain.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<UserEntity, UUID> {
    Optional<UserEntity> findByEmailIgnoreCase(String email);
    List<UserEntity> findByOrganizationIdAndRoleOrderByFullNameAsc(UUID organizationId, String role);
    boolean existsByOrganizationIdAndRoleAndEnabledTrue(UUID organizationId, String role);
    boolean existsByOrganizationIdAndRole(UUID organizationId, String role);
}
