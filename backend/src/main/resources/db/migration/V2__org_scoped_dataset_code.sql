ALTER TABLE datasets DROP CONSTRAINT IF EXISTS datasets_dataset_code_key;
ALTER TABLE datasets ADD CONSTRAINT uq_datasets_org_code UNIQUE (organization_id, dataset_code);
