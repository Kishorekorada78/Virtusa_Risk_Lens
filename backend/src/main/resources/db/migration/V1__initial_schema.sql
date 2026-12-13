CREATE TABLE organizations (
    id UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    weekly_capacity INT NOT NULL DEFAULT 12,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(200) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(32) NOT NULL CHECK (role IN ('care_manager', 'data_engineer')),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_org_role ON users(organization_id, role);

CREATE TABLE datasets (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES users(id),
    dataset_code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    customer_name VARCHAR(255),
    description TEXT,
    effective_date DATE,
    row_count INT NOT NULL,
    column_count INT NOT NULL,
    size_kb INT NOT NULL,
    valid_row_count INT NOT NULL DEFAULT 0,
    quarantined_row_count INT NOT NULL DEFAULT 0,
    missing_cell_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
    duplicate_member_ids INT NOT NULL DEFAULT 0,
    invalid_dates INT NOT NULL DEFAULT 0,
    columns_json TEXT NOT NULL,
    raw_rows_json TEXT NOT NULL,
    validation_checks_json TEXT NOT NULL,
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_datasets_org_created ON datasets(organization_id, created_at DESC);

CREATE TABLE column_mappings (
    id UUID PRIMARY KEY,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    source_column VARCHAR(255) NOT NULL,
    target_field VARCHAR(255) NOT NULL,
    target_label VARCHAR(255) NOT NULL,
    description TEXT,
    confidence DOUBLE PRECISION NOT NULL,
    match_method VARCHAR(32) NOT NULL,
    required BOOLEAN NOT NULL,
    approved BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    CONSTRAINT uq_column_mappings_dataset_source UNIQUE (dataset_id, source_column)
);

CREATE INDEX idx_column_mappings_dataset ON column_mappings(dataset_id);

CREATE TABLE mapping_value_rules (
    id UUID PRIMARY KEY,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    field_name VARCHAR(128) NOT NULL,
    source_value VARCHAR(255) NOT NULL,
    target_value VARCHAR(255) NOT NULL,
    editable BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_value_rule_dataset_field_source UNIQUE (dataset_id, field_name, source_value)
);

CREATE TABLE validation_issues (
    id UUID PRIMARY KEY,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    row_number INT NOT NULL,
    member_external_id VARCHAR(128),
    field_name VARCHAR(128) NOT NULL,
    issue_code VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL,
    message TEXT NOT NULL,
    raw_row_json TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_validation_issues_dataset ON validation_issues(dataset_id);

CREATE TABLE members (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    external_member_id VARCHAR(128) NOT NULL,
    age_band VARCHAR(32) NOT NULL,
    visit_count_90d INT NOT NULL DEFAULT 0,
    chronic_count INT NOT NULL DEFAULT 0,
    last_reviewed_at TIMESTAMPTZ,
    assigned_to VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_member_org_dataset_ext UNIQUE (organization_id, dataset_id, external_member_id)
);

CREATE INDEX idx_members_org_dataset ON members(organization_id, dataset_id);
CREATE INDEX idx_members_org_ext ON members(organization_id, external_member_id);

CREATE TABLE model_versions (
    id UUID PRIMARY KEY,
    model_name VARCHAR(200) NOT NULL,
    model_version VARCHAR(128) NOT NULL UNIQUE,
    prediction_horizon VARCHAR(64) NOT NULL,
    data_origin VARCHAR(32) NOT NULL,
    evaluation_json TEXT,
    trained_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE scoring_runs (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    model_version_id UUID NOT NULL REFERENCES model_versions(id),
    triggered_by UUID REFERENCES users(id),
    status VARCHAR(32) NOT NULL,
    scored_count INT NOT NULL DEFAULT 0,
    quarantined_count INT NOT NULL DEFAULT 0,
    high_threshold INT NOT NULL DEFAULT 65,
    medium_threshold INT NOT NULL DEFAULT 40,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_message TEXT
);

CREATE INDEX idx_scoring_runs_org_started ON scoring_runs(organization_id, started_at DESC);

CREATE TABLE risk_predictions (
    id UUID PRIMARY KEY,
    scoring_run_id UUID NOT NULL REFERENCES scoring_runs(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    dataset_id UUID NOT NULL REFERENCES datasets(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    model_version_id UUID NOT NULL REFERENCES model_versions(id),
    risk_probability DOUBLE PRECISION NOT NULL,
    risk_score INT NOT NULL,
    tier VARCHAR(16) NOT NULL CHECK (tier IN ('high', 'medium', 'lower')),
    prediction_horizon VARCHAR(64) NOT NULL,
    reasons_json TEXT NOT NULL,
    summary TEXT NOT NULL,
    scored_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_prediction_run_member UNIQUE (scoring_run_id, member_id)
);

CREATE INDEX idx_predictions_org_run_score ON risk_predictions(organization_id, scoring_run_id, risk_score DESC);
CREATE INDEX idx_predictions_member ON risk_predictions(member_id, scored_at DESC);

CREATE TABLE interventions (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    owner_name VARCHAR(200) NOT NULL,
    due_date DATE NOT NULL,
    channel VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'assigned',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_interventions_member ON interventions(member_id, created_at DESC);

CREATE TABLE member_notes (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    author_name VARCHAR(200) NOT NULL,
    author_id UUID REFERENCES users(id),
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_member_notes_member ON member_notes(member_id, created_at DESC);

CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    event_code VARCHAR(64) NOT NULL UNIQUE,
    action VARCHAR(32) NOT NULL CHECK (action IN ('dataset', 'mapping', 'worklist', 'outreach', 'model')),
    title VARCHAR(255) NOT NULL,
    actor_name VARCHAR(200) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    detail TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_org_created ON audit_events(organization_id, created_at DESC);
