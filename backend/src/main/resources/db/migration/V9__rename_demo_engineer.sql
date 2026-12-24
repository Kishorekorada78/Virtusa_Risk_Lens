-- Keep the demo user's ID, password hash, organization and audit references.
UPDATE users
SET email = 'example_name@dataengineer.com'
WHERE lower(email) = 'engineer@risklens.local'
  AND role = 'data_engineer'
  AND organization_id IN (SELECT id FROM organizations WHERE slug = 'risklens-demo')
  AND NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = 'example_name@dataengineer.com');
