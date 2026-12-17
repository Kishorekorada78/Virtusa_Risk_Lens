CREATE TABLE research_runs (
    id UUID PRIMARY KEY,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users(id),
    model_id VARCHAR(40) NOT NULL,
    model_version VARCHAR(120) NOT NULL,
    row_count INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_research_runs_org_created ON research_runs(organization_id, created_at DESC);

CREATE TABLE research_estimates (
    id UUID PRIMARY KEY,
    run_id UUID NOT NULL REFERENCES research_runs(id) ON DELETE CASCADE,
    member_ref VARCHAR(64) NOT NULL,
    score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
    probability DOUBLE PRECISION NOT NULL CHECK (probability BETWEEN 0 AND 1),
    factors_json TEXT NOT NULL,
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES users(id),
    UNIQUE (run_id, member_ref)
);
CREATE INDEX idx_research_estimates_run_score ON research_estimates(run_id, score DESC);
