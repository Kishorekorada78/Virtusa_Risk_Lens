CREATE UNIQUE INDEX uq_one_data_engineer_per_organization
    ON users (organization_id) WHERE role = 'data_engineer';
CREATE UNIQUE INDEX uq_organization_normalized_name ON organizations (lower(trim(name)));
