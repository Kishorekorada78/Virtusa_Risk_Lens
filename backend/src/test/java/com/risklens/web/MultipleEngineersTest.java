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

    @Test void twoEngineersSameOrganization() throws Exception {
        try (var mocks = MockitoAnnotations.openMocks(this)) {
            var org = new OrganizationEntity();
            org.setId(UUID.randomUUID());
            org.setName("Demo");
            when(organizations.findBySlug("demo")).thenReturn(Optional.of(org));
            for (String email : List.of("one@dataengineer.com", "two@dataengineer.com")) {
                var request = new RegisterRequest("Demo Staff", email, "Demo", "DemoOnly123!", "data_engineer", null);
                assertEquals(201, controller.register(request).getStatusCode().value());
            }
            verify(users, times(2)).save(argThat(u -> u.getOrganization() == org && "data_engineer".equals(u.getRole())));
        }
    }
}
