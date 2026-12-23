package com.risklens.web;

import com.risklens.config.RiskLensProperties;
import com.risklens.config.SecurityConfig;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.util.Optional;
import java.util.UUID;
import com.risklens.dto.ApiDtos.HomeStatsDto;
import com.risklens.dto.ApiDtos.MappingProgressDto;
import com.risklens.dto.ApiDtos.MappingResponseDto;
import com.risklens.dto.ApiDtos.CapacityDto;
import com.risklens.repo.OrganizationRepository;
import com.risklens.repo.UserRepository;
import com.risklens.service.CurrentUserService;
import org.springframework.jdbc.core.JdbcTemplate;
import com.risklens.service.AuditService;
import com.risklens.service.DatasetService;
import com.risklens.service.MappingService;
import com.risklens.service.WorklistService;
import com.risklens.service.WorkspaceInsightsService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        AuthController.class,
        AccessRequestController.class,
        ScoreDeliveryController.class,
        DatasetController.class,
        MappingController.class,
        DiseaseRiskController.class,
        WorkspaceInsightsController.class,
        WorklistController.class
})
@Import({SecurityConfig.class, RiskLensProperties.class, GlobalExceptionHandler.class})
class SecurityAndControllerWebTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private com.risklens.service.ScoreDeliveryService deliveries;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private OrganizationRepository organizationRepository;
    @MockitoBean private CurrentUserService currentUserService;
    @MockitoBean private JdbcTemplate jdbcTemplate;
    @MockitoBean private AuditService auditService;
    @MockitoBean private RestClient mlRestClient;
    @MockitoBean private DatasetService datasetService;
    @MockitoBean private MappingService mappingService;
    @MockitoBean private WorklistService worklistService;
    @MockitoBean private WorkspaceInsightsService workspaceInsightsService;

    @Autowired private PasswordEncoder encoder;

    @Test
    void engineerRegistrationAndLoginUseTheStoredRole() throws Exception {
        OrganizationEntity org = new OrganizationEntity();
        org.setId(UUID.randomUUID());
        org.setName("Test Org");
        when(organizationRepository.findBySlug("test-org")).thenReturn(Optional.of(org));
        mockMvc.perform(post("/api/auth/register").contentType("application/json")
                .content("""
                    {"fullName":"Test User","email":"Test_User@DATAENGINEER.COM","organisation":"Test Org",
                     "password":"Password123!","role":"data_engineer"}
                    """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("test_user@dataengineer.com"));

        UserEntity user = new UserEntity();
        user.setEmail("test_user@dataengineer.com");
        user.setOrganization(org);
        user.setRole("data_engineer");
        user.setPasswordHash(encoder.encode("Password123!"));
        when(userRepository.findByEmailIgnoreCase(user.getEmail())).thenReturn(Optional.of(user));
        String login = """
                {"email":"test_user@dataengineer.com","password":"Password123!","role":"data_engineer"}
                """;
        mockMvc.perform(post("/api/auth/login").contentType("application/json")
                .content(login.replace("data_engineer", "care_manager")))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/login").contentType("application/json")
                .content(login.replace("Password123!", "incorrect")))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/login").contentType("application/json").content(login))
                .andExpect(status().isOk());
    }

    @Test
    void engineerCannotSignInOutsideDomainEvenWithoutRole() throws Exception {
        UserEntity user = new UserEntity();
        user.setEmail("user@dataengineer.com.example.org");
        user.setRole("data_engineer");
        user.setPasswordHash(encoder.encode("Password123!"));
        when(userRepository.findByEmailIgnoreCase(user.getEmail())).thenReturn(Optional.of(user));
        mockMvc.perform(post("/api/auth/login").contentType("application/json")
                .content("""
                    {"email":"user@dataengineer.com.example.org","password":"Password123!"}
                    """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void healthEndpointIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));

        mockMvc.perform(get("/api/public/evidence"))
                .andExpect(status().isOk());
    }

    @Test
    void unauthenticatedRequestReturns401Json() throws Exception {
        mockMvc.perform(get("/api/home"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        mockMvc.perform(get("/api/disease-risk/models")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/insights/alerts")).andExpect(status().isUnauthorized());
    }

    @Test
    void registrationRejectsWrongEngineerDomain() throws Exception {
        mockMvc.perform(post("/api/auth/register").with(csrf()).contentType("application/json")
                .content("""
                    {"fullName":"Test User","email":"test@example.org","organisation":"Test Org",
                     "password":"Password123!","role":"data_engineer"}
                    """))
                .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser(username = "care@risklens.local", roles = "CARE_MANAGER")
    void careManagerCanReadHomeAndIsForbiddenFromMapping() throws Exception {
        mockMvc.perform(get("/api/insights/alerts")).andExpect(status().isOk());
        mockMvc.perform(get("/api/insights/monitoring")).andExpect(status().isForbidden());
        when(worklistService.getHomeStats()).thenReturn(new HomeStatsDto(
                List.of(), List.of(), "", List.of(),
                new CapacityDto(12, 0, "members / week"),
                null, null, "production"
        ));

        mockMvc.perform(get("/api/home"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dataSource").value("production"));

        mockMvc.perform(get("/api/mapping"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(get("/api/datasets/current"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    @WithMockUser(username = "example_name@dataengineer.com", roles = "DATA_ENGINEER")
    void dataEngineerCanAccessDatasetsAndMappingAndIsForbiddenFromWorklist() throws Exception {
        mockMvc.perform(get("/api/insights/monitoring")).andExpect(status().isOk());
        mockMvc.perform(get("/api/insights/alerts")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/insights/follow-ups")).andExpect(status().isForbidden());
        when(datasetService.getCurrentDataset()).thenReturn(null);
        when(mappingService.getMapping(null)).thenReturn(new MappingResponseDto(
                List.of(),
                new MappingProgressDto(0, 9, false),
                List.of("member_id"),
                List.of(),
                null,
                "production"
        ));

        mockMvc.perform(get("/api/datasets/current"))
                .andExpect(status().isOk())
                .andExpect(content().string("null"));

        mockMvc.perform(get("/api/mapping"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.progress.totalRequired").value(9));

        mockMvc.perform(get("/api/members"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));

        mockMvc.perform(get("/api/home"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void publicRegistrationRejectsUnknownRole() throws Exception {
        String payload = """
                {
                  "fullName": "Test User",
                  "email": "test@example.org",
                  "organisation": "Test Org",
                  "password": "Password123!",
                  "role": "nurse"
                }
                """;
        mockMvc.perform(post("/api/auth/register")
                        .with(csrf())
                        .contentType("application/json")
                        .content(payload))
                .andExpect(status().isBadRequest());
    }

    @Test
    void publicRegistrationRejectsWeakPassword() throws Exception {
        String payload = """
                {
                  "fullName": "Test User",
                  "email": "weak@example.org",
                  "organisation": "Test Org",
                  "password": "short",
                  "role": "care_manager"
                }
                """;
        mockMvc.perform(post("/api/auth/register")
                        .with(csrf())
                        .contentType("application/json")
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void careSignupUsesOrganizationNameAndWaitsForApproval() throws Exception {
        var plan = new OrganizationEntity();
        plan.setId(UUID.randomUUID());
        plan.setName("Demo Health Plan");
        when(organizationRepository.findByNameIgnoreCase(plan.getName())).thenReturn(List.of(plan));
        when(userRepository.existsByOrganizationIdAndRoleAndEnabledTrue(plan.getId(), "data_engineer")).thenReturn(true);
        mockMvc.perform(post("/api/auth/register").contentType("application/json").content("""
                {"fullName":"Test Manager","email":"manager@example.org","organisation":"Demo Health Plan",
                 "password":"Password123!","role":"care_manager"}
                """)).andExpect(status().isAccepted());
        org.mockito.Mockito.verify(userRepository, org.mockito.Mockito.never()).save(org.mockito.ArgumentMatchers.any());
    }

    @Test
    @WithMockUser(roles = "CARE_MANAGER")
    void careManagerCannotApproveOrSend() throws Exception {
        mockMvc.perform(get("/api/access-requests")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/access-requests/"+UUID.randomUUID()+"/approve").with(csrf())).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/score-deliveries/"+UUID.randomUUID()+"/send/"+UUID.randomUUID()).with(csrf()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/score-deliveries")).andExpect(status().isOk());
    }

    @Test
    @WithMockUser(roles = "DATA_ENGINEER")
    void engineerCanSendButCannotReadInbox() throws Exception {
        mockMvc.perform(get("/api/score-deliveries")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/score-deliveries/"+UUID.randomUUID()+"/send/"+UUID.randomUUID()).with(csrf()))
                .andExpect(status().isOk());
    }
}
