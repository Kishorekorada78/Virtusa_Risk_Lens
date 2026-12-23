package com.risklens.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.risklens.domain.AuditEventEntity;
import com.risklens.domain.ModelVersionEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.ml.MlServiceClient;
import com.risklens.repo.AuditEventRepository;
import com.risklens.repo.ModelVersionRepository;
import com.risklens.repo.OrganizationRepository;
import com.risklens.repo.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final RiskLensProperties properties;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final ModelVersionRepository modelVersionRepository;
    private final AuditEventRepository auditEventRepository;
    private final PasswordEncoder passwordEncoder;
    private final MlServiceClient mlServiceClient;
    private final ObjectMapper objectMapper;

    public DataSeeder(
            RiskLensProperties properties,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            ModelVersionRepository modelVersionRepository,
            AuditEventRepository auditEventRepository,
            PasswordEncoder passwordEncoder,
            MlServiceClient mlServiceClient,
            ObjectMapper objectMapper
    ) {
        this.properties = properties;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.modelVersionRepository = modelVersionRepository;
        this.auditEventRepository = auditEventRepository;
        this.passwordEncoder = passwordEncoder;
        this.mlServiceClient = mlServiceClient;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.getDemoSeed().isEnabled()) {
            syncInitialModelVersion();
            return;
        }
        OrganizationEntity org = organizationRepository.findBySlug("risklens-demo")
                .orElseGet(() -> {
                    OrganizationEntity created = new OrganizationEntity();
                    created.setId(UUID.randomUUID());
                    created.setName("RiskLens Demo Health Plan");
                    created.setSlug("risklens-demo");
                    created.setWeeklyCapacity(12);
                    created.setCreatedAt(Instant.now());
                    return organizationRepository.save(created);
                });

        if (properties.getDemoSeed().isEnabled()) {
            String demoPass = properties.getDemoSeed().getPassword();
            if (!userRepository.existsByOrganizationIdAndRole(org.getId(), "data_engineer")) {
                seedUserIfMissing(org, "example_name@dataengineer.com", "Maya Patel", "data_engineer", demoPass);
            }
            seedUserIfMissing(org, "care@risklens.local", "Elena Rostova", "care_manager", demoPass);
            seedUserIfMissing(org, "care.alex@risklens.local", "Alex Rivera", "care_manager", demoPass);
        }

        syncInitialModelVersion();
    }

    private void seedUserIfMissing(
            OrganizationEntity org,
            String email,
            String fullName,
            String role,
            String rawPassword
    ) {
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return;
        }
        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setOrganization(org);
        user.setEmail(email);
        user.setFullName(fullName);
        user.setRole(role);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setEnabled(true);
        user.setCreatedAt(Instant.now());
        userRepository.save(user);
        log.info("Seeded local demo {} user: {}", role, email);
    }

    private void syncInitialModelVersion() {
        try {
            Map<String, Object> info = mlServiceClient.getModelInfo();
            Map<String, Object> evaluation = mlServiceClient.getEvaluation();
            String version = String.valueOf(info.get("modelVersion"));
            if (modelVersionRepository.findByModelVersion(version).isEmpty()) {
                ModelVersionEntity mv = new ModelVersionEntity();
                mv.setId(UUID.randomUUID());
                mv.setModelName(String.valueOf(info.get("modelName")));
                mv.setModelVersion(version);
                mv.setPredictionHorizon(String.valueOf(info.get("predictionHorizon")));
                mv.setDataOrigin(String.valueOf(info.getOrDefault("dataOrigin", "synthetic")));
                mv.setEvaluationJson(objectMapper.writeValueAsString(evaluation));
                Object trainedAt = info.get("trainedAt");
                if (trainedAt != null) {
                    mv.setTrainedAt(Instant.parse(String.valueOf(trainedAt)));
                }
                mv.setCreatedAt(Instant.now());
                modelVersionRepository.save(mv);

                organizationRepository.findBySlug("risklens-demo").ifPresent(org -> {
                    if (auditEventRepository.countByOrganizationId(org.getId()) == 0) {
                        AuditEventEntity ev = new AuditEventEntity();
                        ev.setId(UUID.randomUUID());
                        ev.setOrganization(org);
                        ev.setEventCode("AUD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
                        ev.setAction("model");
                        ev.setTitle("Model artifact registered");
                        ev.setActorName("System");
                        ev.setActorRole("data_engineer");
                        ev.setDetail("Registered ML model " + version + " (" + mv.getPredictionHorizon() + " horizon).");
                        ev.setCreatedAt(Instant.now());
                        auditEventRepository.save(ev);
                    }
                });
            }
        } catch (Exception ex) {
            log.warn("ML service unavailable during startup seed ({}); model version will sync on first scoring or evidence call.", ex.getMessage());
        }
    }
}
