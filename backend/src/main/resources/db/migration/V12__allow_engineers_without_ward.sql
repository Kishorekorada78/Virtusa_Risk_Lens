-- Only Care Managers receive a ward. Existing unassigned accounts see no runs.
ALTER TABLE users DROP CONSTRAINT users_check,
  ADD CONSTRAINT users_ward_role CHECK (ward IS NULL OR (role='care_manager' AND ward BETWEEN 1 AND 9999));
