ALTER TABLE users ADD COLUMN ward INTEGER CHECK (ward BETWEEN 1 AND 9999 AND role='care_manager');
CREATE UNIQUE INDEX one_active_manager_per_ward ON users(organization_id, ward) WHERE enabled AND ward IS NOT NULL;
ALTER TABLE users ADD UNIQUE (organization_id,id);
ALTER TABLE datasets ADD COLUMN manager_id UUID,
  ADD FOREIGN KEY (organization_id,manager_id) REFERENCES users(organization_id,id);
ALTER TABLE research_runs ADD COLUMN manager_id UUID,
  ADD FOREIGN KEY (organization_id,manager_id) REFERENCES users(organization_id,id);
CREATE INDEX datasets_manager ON datasets(organization_id,manager_id);
