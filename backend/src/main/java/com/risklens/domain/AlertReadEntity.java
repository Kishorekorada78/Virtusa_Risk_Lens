package com.risklens.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "workspace_alert_reads")
public class AlertReadEntity {
    @Id private UUID id;
    @Column(name = "organization_id", nullable = false) private UUID organizationId;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "prediction_id", nullable = false) private UUID predictionId;
    @Column(name = "read_at", nullable = false) private Instant readAt;

    public AlertReadEntity() {}
    public UUID getId() { return id; }
    public AlertReadEntity(UUID id, UUID organizationId, UUID userId, UUID predictionId, Instant readAt) {
        this.id = id;
        this.organizationId = organizationId;
        this.userId = userId;
        this.predictionId = predictionId;
        this.readAt = readAt;
    }
}
