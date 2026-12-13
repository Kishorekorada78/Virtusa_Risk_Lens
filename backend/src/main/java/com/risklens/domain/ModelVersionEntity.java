package com.risklens.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "model_versions")
public class ModelVersionEntity {

    @Id
    private UUID id;

    @Column(name = "model_name", nullable = false, length = 200)
    private String modelName;

    @Column(name = "model_version", nullable = false, unique = true, length = 128)
    private String modelVersion;

    @Column(name = "prediction_horizon", nullable = false, length = 64)
    private String predictionHorizon;

    @Column(name = "data_origin", nullable = false, length = 32)
    private String dataOrigin;

    @Column(name = "evaluation_json", columnDefinition = "text")
    private String evaluationJson;

    @Column(name = "trained_at")
    private Instant trainedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getModelName() {
        return modelName;
    }

    public void setModelName(String modelName) {
        this.modelName = modelName;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }

    public String getPredictionHorizon() {
        return predictionHorizon;
    }

    public void setPredictionHorizon(String predictionHorizon) {
        this.predictionHorizon = predictionHorizon;
    }

    public String getDataOrigin() {
        return dataOrigin;
    }

    public void setDataOrigin(String dataOrigin) {
        this.dataOrigin = dataOrigin;
    }

    public String getEvaluationJson() {
        return evaluationJson;
    }

    public void setEvaluationJson(String evaluationJson) {
        this.evaluationJson = evaluationJson;
    }

    public Instant getTrainedAt() {
        return trainedAt;
    }

    public void setTrainedAt(Instant trainedAt) {
        this.trainedAt = trainedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
