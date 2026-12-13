package com.risklens.repo;

import com.risklens.domain.MappingValueRuleEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MappingValueRuleRepository extends JpaRepository<MappingValueRuleEntity, UUID> {
    List<MappingValueRuleEntity> findByDatasetIdOrderByFieldNameAscSourceValueAsc(UUID datasetId);
    Optional<MappingValueRuleEntity> findByIdAndDatasetOrganizationId(UUID id, UUID organizationId);
}
