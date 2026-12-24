package com.risklens.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "datasets")
public class DatasetEntity implements Persistable<UUID> {

    @Id
    private UUID id;

    @Transient
    private boolean newEntity = true;

    @PostLoad
    @PostPersist
    private void markNotNew() {
        this.newEntity = false;
    }

    @Override
    public boolean isNew() {
        return newEntity;
    }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private OrganizationEntity organization;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "uploaded_by")
    private UserEntity uploadedBy;

    @Column(name = "dataset_code", nullable = false, length = 64)
    private String datasetCode;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "original_filename", nullable = false, length = 255)
    private String originalFilename;

    @Column(name = "customer_name", length = 255)
    private String customerName;

    @Column(name = "description", columnDefinition = "text")
    private String description;

    @Column(name = "effective_date")
    private LocalDate effectiveDate;

    @Column(name = "row_count", nullable = false)
    private int rowCount;

    @Column(name = "column_count", nullable = false)
    private int columnCount;

    @Column(name = "size_kb", nullable = false)
    private int sizeKb;

    @Column(name = "valid_row_count", nullable = false)
    private int validRowCount;

    @Column(name = "quarantined_row_count", nullable = false)
    private int quarantinedRowCount;

    @Column(name = "missing_cell_pct", nullable = false)
    private double missingCellPct;

    @Column(name = "duplicate_member_ids", nullable = false)
    private int duplicateMemberIds;

    @Column(name = "invalid_dates", nullable = false)
    private int invalidDates;

    @Column(name = "columns_json", nullable = false, columnDefinition = "text")
    private String columnsJson;

    @Column(name = "raw_rows_json", nullable = false, columnDefinition = "text")
    private String rawRowsJson;

    @Column(name = "validation_checks_json", nullable = false, columnDefinition = "text")
    private String validationChecksJson;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public OrganizationEntity getOrganization() {
        return organization;
    }

    public void setOrganization(OrganizationEntity organization) {
        this.organization = organization;
    }

    public UserEntity getUploadedBy() {
        return uploadedBy;
    }

    public void setUploadedBy(UserEntity uploadedBy) {
        this.uploadedBy = uploadedBy;
    }

    public String getDatasetCode() {
        return datasetCode;
    }

    public void setDatasetCode(String datasetCode) {
        this.datasetCode = datasetCode;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getOriginalFilename() {
        return originalFilename;
    }

    public void setOriginalFilename(String originalFilename) {
        this.originalFilename = originalFilename;
    }

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public LocalDate getEffectiveDate() {
        return effectiveDate;
    }

    public void setEffectiveDate(LocalDate effectiveDate) {
        this.effectiveDate = effectiveDate;
    }

    public int getRowCount() {
        return rowCount;
    }

    public void setRowCount(int rowCount) {
        this.rowCount = rowCount;
    }

    public int getColumnCount() {
        return columnCount;
    }

    public void setColumnCount(int columnCount) {
        this.columnCount = columnCount;
    }

    public int getSizeKb() {
        return sizeKb;
    }

    public void setSizeKb(int sizeKb) {
        this.sizeKb = sizeKb;
    }

    public int getValidRowCount() {
        return validRowCount;
    }

    public void setValidRowCount(int validRowCount) {
        this.validRowCount = validRowCount;
    }

    public int getQuarantinedRowCount() {
        return quarantinedRowCount;
    }

    public void setQuarantinedRowCount(int quarantinedRowCount) {
        this.quarantinedRowCount = quarantinedRowCount;
    }

    public double getMissingCellPct() {
        return missingCellPct;
    }

    public void setMissingCellPct(double missingCellPct) {
        this.missingCellPct = missingCellPct;
    }

    public int getDuplicateMemberIds() {
        return duplicateMemberIds;
    }

    public void setDuplicateMemberIds(int duplicateMemberIds) {
        this.duplicateMemberIds = duplicateMemberIds;
    }

    public int getInvalidDates() {
        return invalidDates;
    }

    public void setInvalidDates(int invalidDates) {
        this.invalidDates = invalidDates;
    }

    public String getColumnsJson() {
        return columnsJson;
    }

    public void setColumnsJson(String columnsJson) {
        this.columnsJson = columnsJson;
    }

    public String getRawRowsJson() {
        return rawRowsJson;
    }

    public void setRawRowsJson(String rawRowsJson) {
        this.rawRowsJson = rawRowsJson;
    }

    public String getValidationChecksJson() {
        return validationChecksJson;
    }

    public void setValidationChecksJson(String validationChecksJson) {
        this.validationChecksJson = validationChecksJson;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    @Column(name = "manager_id")
    private UUID managerId;
    public UUID getManagerId() { return managerId; }
    public void setManagerId(UUID managerId) { this.managerId = managerId; }
}
