package com.risklens.service;

import com.risklens.domain.AuditEventEntity;
import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.repo.AuditEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditEventRepository auditEventRepository;

    public AuditService(AuditEventRepository auditEventRepository) {
        this.auditEventRepository = auditEventRepository;
    }

    @Transactional
    public void record(OrganizationEntity org, UserEntity actor, String action, String title, String detail) {
        AuditEventEntity event = new AuditEventEntity();
        event.setId(UUID.randomUUID());
        event.setOrganization(org);
        event.setEventCode("AUD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        event.setAction(action);
        event.setTitle(title);
        event.setActorId(actor == null ? null : actor.getId());
        event.setActorName(actor != null ? actor.getFullName() : "System");
        event.setActorRole(actor != null ? actor.getRole() : "data_engineer");
        event.setDetail(detail);
        event.setCreatedAt(Instant.now());
        auditEventRepository.save(event);
    }
}
