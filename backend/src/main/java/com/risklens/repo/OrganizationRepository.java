package com.risklens.repo;

import com.risklens.domain.OrganizationEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OrganizationRepository extends JpaRepository<OrganizationEntity, UUID> {
    java.util.List<OrganizationEntity> findByNameIgnoreCase(String name);
    Optional<OrganizationEntity> findBySlug(String slug);
}
