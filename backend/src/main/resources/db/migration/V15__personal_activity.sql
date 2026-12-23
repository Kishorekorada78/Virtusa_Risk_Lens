ALTER TABLE audit_events ADD COLUMN actor_id UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX audit_actor_time ON audit_events(organization_id, actor_id, created_at DESC);
