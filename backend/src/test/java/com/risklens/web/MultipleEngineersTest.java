package com.risklens.web;

import com.risklens.domain.OrganizationEntity;
import com.risklens.dto.ApiDtos.RegisterRequest;
import com.risklens.repo.*;
import org.junit.jupiter.api.Test;
import org.mockito.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.*;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class MultipleEngineersTest {
    @Mock UserRepository users;
    @Mock OrganizationRepository organizations;
    @Mock PasswordEncoder encoder;
    @InjectMocks AuthController controller;

    @Test void rejectsSecondEngineerInSameOrganization() throws Exception {
        try (var mocks = MockitoAnnotations.openMocks(this)) {
            var org = new OrganizationEntity();
            org.setId(UUID.randomUUID());
            org.setName("Demo");
            when(organizations.findBySlug("demo")).thenReturn(Optional.of(org));
            when(users.existsByOrganizationIdAndRole(org.getId(), "data_engineer")).thenReturn(false, true);
            var first = new RegisterRequest("First", "one@dataengineer.com", "Demo", "DemoOnly123!", "data_engineer", null);
            var next = new RegisterRequest("Second", "two@dataengineer.com", " DEMO ", "DemoOnly123!", "data_engineer", null);
            assertEquals(201, controller.register(first).getStatusCode().value());
            var conflict = assertThrows(org.springframework.web.server.ResponseStatusException.class,
                    () -> controller.register(next));
            assertEquals(409, conflict.getStatusCode().value());
            verify(users, times(1)).saveAndFlush(argThat(u -> u.getOrganization() == org && "data_engineer".equals(u.getRole())));
        }
    }
}
