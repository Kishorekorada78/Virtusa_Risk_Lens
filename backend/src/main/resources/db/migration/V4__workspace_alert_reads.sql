CREATE TABLE workspace_alert_reads (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prediction_id UUID NOT NULL REFERENCES risk_predictions(id) ON DELETE CASCADE,
    read_at TIMESTAMPTZ NOT NULL,
    UNIQUE (user_id, prediction_id)
);
CREATE INDEX idx_prediction_org_scored ON risk_predictions (organization_id, scored_at DESC);
CREATE INDEX idx_member_org_external ON members (organization_id, external_member_id);
