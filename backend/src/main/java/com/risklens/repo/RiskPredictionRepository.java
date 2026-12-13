package com.risklens.repo;

import com.risklens.domain.RiskPredictionEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RiskPredictionRepository extends JpaRepository<RiskPredictionEntity, UUID> {
    @EntityGraph(attributePaths = {"member", "modelVersion"})
    List<RiskPredictionEntity> findByScoringRunIdOrderByRiskScoreDesc(UUID scoringRunId);
    Optional<RiskPredictionEntity> findByScoringRunIdAndMemberId(UUID scoringRunId, UUID memberId);
    Optional<RiskPredictionEntity> findFirstByOrganizationIdAndMemberIdOrderByScoredAtDesc(UUID organizationId, UUID memberId);
}
