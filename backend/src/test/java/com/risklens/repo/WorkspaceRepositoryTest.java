package com.risklens.repo;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.data.domain.PageRequest;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/** Starts the JPA repositories and exercises the monitoring and history queries on an isolated database. */
@DataJpaTest(properties = {"spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=create-drop"})
class WorkspaceRepositoryTest {
    @Autowired RiskPredictionRepository predictions;
    @Autowired ScoringRunRepository runs;
    @Autowired DatasetRepository datasets;
    @Autowired InterventionRepository interventions;
    @Autowired AlertReadRepository reads;

    @Test
    void emptyWorkspaceQueriesAreScopedAndExecutable() {
        UUID org = UUID.randomUUID();
        var page = PageRequest.of(0, 20);
        assertTrue(predictions.findByOrganizationIdAndDatasetManagerIdAndMemberExternalMemberIdAndScoringRunStatusOrderByScoredAtDesc(
                org, UUID.randomUUID(), "M1", "completed", page).isEmpty());
        assertNull(predictions.averageScore(UUID.randomUUID()));
        assertEquals(0, predictions.countByScoringRunId(UUID.randomUUID()));
        assertEquals(0, interventions.countAssignedMembers(org, java.util.List.of(UUID.randomUUID())));
        assertTrue(interventions.findByOrganizationIdAndMemberDatasetManagerIdAndStatusOrderByDueDateAscCreatedAtDesc(org, UUID.randomUUID(), "assigned", page).isEmpty());
        assertTrue(runs.findByOrganizationIdAndStatusOrderByCompletedAtDesc(org, "completed", page).isEmpty());
        assertTrue(datasets.findByOrganizationIdOrderByCreatedAtDesc(org, page).isEmpty());
        assertFalse(reads.existsById(UUID.randomUUID()));
    }
}
