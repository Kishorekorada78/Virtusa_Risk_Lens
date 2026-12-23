package com.risklens.repo;

import com.risklens.domain.RiskPredictionEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RiskPredictionRepository extends JpaRepository<RiskPredictionEntity, UUID> {
    @EntityGraph(attributePaths = {"member", "modelVersion"})
    @Query("select p from RiskPredictionEntity p where p.scoringRun.id = ?1 order by p.riskScore desc, p.member.externalMemberId asc, p.id asc")
    List<RiskPredictionEntity> findByScoringRunIdOrderByRiskScoreDesc(UUID scoringRunId);
    Optional<RiskPredictionEntity> findByScoringRunIdAndMemberId(UUID scoringRunId, UUID memberId);
    Optional<RiskPredictionEntity> findFirstByOrganizationIdAndMemberIdOrderByScoredAtDesc(UUID organizationId, UUID memberId);
    @EntityGraph(attributePaths = {"member", "modelVersion"})
    List<RiskPredictionEntity> findByOrganizationIdAndDatasetManagerIdAndMemberExternalMemberIdAndScoringRunStatusOrderByScoredAtDesc(
            UUID organizationId, UUID managerId, String externalMemberId, String status, Pageable pageable);
    long countByScoringRunId(UUID runId);
    long countByScoringRunIdAndTier(UUID runId, String tier);
    @Query("select avg(p.riskScore) from RiskPredictionEntity p where p.scoringRun.id = :run")
    Double averageScore(@Param("run") UUID runId);
}
