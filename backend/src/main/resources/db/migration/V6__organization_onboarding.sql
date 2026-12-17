CREATE TABLE care_manager_access_requests (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    full_name VARCHAR(200) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255),
    status VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_pending_care_manager_request_email ON care_manager_access_requests (lower(email)) WHERE status = 'pending';
CREATE INDEX idx_access_requests_org_pending ON care_manager_access_requests (organization_id, created_at DESC) WHERE status = 'pending';
CREATE UNIQUE INDEX uq_one_data_engineer_per_organization ON users (organization_id) WHERE role = 'data_engineer';
