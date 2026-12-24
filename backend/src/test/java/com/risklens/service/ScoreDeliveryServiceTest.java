package com.risklens.service;

import com.risklens.domain.*;
import com.risklens.repo.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ScoreDeliveryServiceTest {
    final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    final CurrentUserService current = mock(CurrentUserService.class);
    final UserRepository users = mock(UserRepository.class);
    final ScoringRunRepository runs = mock(ScoringRunRepository.class);
    final ScoreDeliveryService service = new ScoreDeliveryService(current, jdbc, users, runs, mock(WorkspaceInsightsService.class));
    final OrganizationEntity org = new OrganizationEntity();

    UserEntity user(String role, boolean enabled) {
        var u = new UserEntity();
        u.setId(UUID.randomUUID());
        u.setOrganization(org);
        u.setRole(role);
        u.setEnabled(enabled);
        return u;
    }

    @Test void eligibleManagersAreActiveAndScoped() {
        org.setId(UUID.randomUUID());
        when(current.requireCurrentUser()).thenReturn(user("data_engineer", true));
        var active = user("care_manager", true);
        when(users.findByOrganizationIdAndRoleOrderByFullNameAsc(org.getId(), "care_manager"))
                .thenReturn(List.of(active, user("care_manager", true), user("care_manager", false)));
        var dataset = new DatasetEntity();
        dataset.setManagerId(active.getId());
        var run = new ScoringRunEntity();
        run.setOrganization(org);
        run.setDataset(dataset);
        UUID id = UUID.randomUUID();
        when(runs.findById(id)).thenReturn(Optional.of(run));
        var options = service.managers(id);
        assertEquals(1, options.size());
        assertEquals(active.getId(), options.get(0).id());
    }

    @Test void otherRecipientsCannotOpenScores() {
        org.setId(UUID.randomUUID());
        var recipient = user("care_manager", true);
        when(current.requireCurrentUser()).thenReturn(recipient);
        UUID id = UUID.randomUUID();
        assertThrows(ResponseStatusException.class, () -> service.open(id));
        verify(jdbc).queryForList(contains("organization_id=? AND recipient_id=?"), eq(UUID.class),
                eq(id), eq(org.getId()), eq(recipient.getId()));
        verifyNoInteractions(runs);
    }

    @Test void duplicateOrIneligibleSendDoesNotReportSuccess() {
        org.setId(UUID.randomUUID());
        var engineer = user("data_engineer", true);
        when(current.requireCurrentUser()).thenReturn(engineer);
        var run = UUID.randomUUID();
        var recipient = UUID.randomUUID();
        assertThrows(ResponseStatusException.class, () -> service.send(run, recipient));
        verify(jdbc).update(contains("ON CONFLICT"), any(UUID.class), eq(engineer.getId()),
                eq(run), eq(org.getId()), eq(recipient));
    }
}
