"""Create a one-use, email- and role-bound invitation SQL file for a database administrator."""
import argparse
import hashlib
import re
import secrets
from pathlib import Path
from uuid import uuid4


def literal(value: str) -> str:
    if not value or any(ord(char) < 32 or char == "\\" for char in value):
        raise ValueError("Values must be nonempty and contain no control characters or backslashes.")
    return "'" + value.replace("'", "''") + "'"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--organization', required=True)
    parser.add_argument('--slug', required=True)
    parser.add_argument('--email', required=True)
    parser.add_argument('--role', choices=['care_manager', 'data_engineer'], required=True)
    parser.add_argument('--output', type=Path, required=True, help='New .invite.sql file')
    parser.add_argument('--create-organization', action='store_true')
    args = parser.parse_args()
    email = args.email.strip().lower()
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,89}', args.slug):
        parser.error('Invalid organization slug.')
    if len(email) > 255 or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email):
        parser.error('Invalid email.')
    if len(args.organization) > 200 or not args.output.name.endswith('.invite.sql'):
        parser.error('Use an organization name up to 200 characters and an .invite.sql output file.')
    try:
        name, slug, mail, role = map(literal, [args.organization, args.slug, email, args.role])
    except ValueError as exc:
        parser.error(str(exc))
    token = secrets.token_hex(32)
    digest = hashlib.sha256(token.encode('ascii')).hexdigest()
    statements = ['BEGIN;']
    if args.create_organization:
        statements.append(f'INSERT INTO organizations (id, name, slug) VALUES ({literal(str(uuid4()))}, {name}, {slug}) ON CONFLICT (slug) DO NOTHING;')
    # The NOT NULL constraint fails if the organization does not match.
    statements.append(f"INSERT INTO registration_invitations (token_hash, organization_id, email, role, expires_at) VALUES ('{digest}', (SELECT id FROM organizations WHERE slug = {slug} AND name = {name}), {mail}, {role}, NOW() + INTERVAL '24 hours');")
    statements.append('COMMIT;')
    with args.output.open('x', encoding='utf-8', newline='\n') as output:
        output.write('\n'.join(statements) + '\n')
    print(f'SQL written to {args.output}. Run it against the migrated database as an administrator.')
    print(f'One-time invitation code (share securely with the intended user): {token}')


if __name__ == '__main__':
    main()
