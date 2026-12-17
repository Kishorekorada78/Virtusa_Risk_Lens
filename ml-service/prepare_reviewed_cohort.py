"""Export a pseudonymised evaluation CSV using an explicitly reviewed local SQL query."""
import argparse
from contextlib import closing
import csv
import hashlib
import hmac
import json
import os
from pathlib import Path
import shutil
import sqlite3
import tempfile
from datetime import date, datetime, timezone

from app.disease_risk import SPECS
from audit_mimic_mapping import MAPPINGS, reviewed
from validate_disease_models import KEYS, load_cohort

MAX_ROWS = 500_000
FUNCTIONS = {'count', 'sum', 'avg', 'min', 'max', 'date', 'datetime', 'julianday', 'strftime', 'substr',
             'coalesce', 'nullif', 'round', 'abs', 'lower', 'upper', 'trim', 'lag', 'lead', 'row_number',
             'dense_rank', 'rank', 'total', 'replace', 'length', 'iif', 'like', 'glob'}


def digest(path: Path) -> str:
    result = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            result.update(chunk)
    return result.hexdigest()


def snapshot_hash(path: Path) -> str:
    for suffix in ('-wal', '-journal'):
        sidecar = Path(str(path) + suffix)
        if sidecar.exists() and sidecar.stat().st_size:
            raise ValueError('Checkpoint and close the SQLite database before reviewing or exporting.')
    return digest(path)


def read_json(path: Path):
    return json.loads(path.read_text(encoding='utf-8'))


def draft(database: Path, query: Path, audit: Path) -> dict:
    mapping = read_json(audit)
    if not isinstance(mapping, dict) or mapping.get('modelId') not in SPECS or not mapping.get('datasetReference'):
        raise ValueError('Invalid mapping audit.')
    return {'modelId': mapping['modelId'], 'datasetReference': mapping['datasetReference'],
            'databaseSha256': snapshot_hash(database), 'querySha256': digest(query), 'mappingAuditSha256': digest(audit),
            'subgroup': None, 'approval': {'approved': False, 'reviewer': '', 'reviewedOn': '', 'evidence': ''},
            'independenceConfirmed': False, 'followupConfirmed': False}


def authorize(action, arg1, arg2, database, trigger):
    if action in (sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ):
        return sqlite3.SQLITE_OK
    if action == sqlite3.SQLITE_FUNCTION and (arg2 or '').lower() in FUNCTIONS:
        return sqlite3.SQLITE_OK
    return sqlite3.SQLITE_DENY


def extract(database: Path, query: Path, audit: Path, protocol: Path, output: Path, receipt: Path, key: bytes):
    if len(key) < 32:
        raise ValueError('Set RISKLENS_PSEUDONYM_KEY to a secret of at least 32 bytes.')
    if output.exists() or receipt.exists() or output.resolve() == receipt.resolve():
        raise ValueError('Output and receipt must be distinct new files.')
    protocol_hash = digest(protocol)
    spec, mapping = read_json(protocol), read_json(audit)
    if not isinstance(spec, dict) or not isinstance(mapping, dict):
        raise ValueError('Protocol and mapping audit must be JSON objects.')
    model, reference = spec.get('modelId'), spec.get('datasetReference')
    if model not in SPECS or not isinstance(reference, str) or not reference.strip():
        raise ValueError('Invalid protocol scope.')
    if (mapping.get('modelId') != model or mapping.get('datasetReference') != reference
            or mapping.get('reviewComplete') is not True):
        raise ValueError('A matching complete mapping review is required.')
    checks = mapping.get('checks')
    if (not isinstance(checks, list) or len(checks) != len(MAPPINGS)
            or any(not isinstance(c, dict) for c in checks)
            or {c.get('field') for c in checks} != set(MAPPINGS)
            or any(c.get('status') != 'reviewed' or c.get('missingColumns') != []
                   or not reviewed(c.get('review'), date.today()) for c in checks)):
        raise ValueError('Every mapping must have a completed review and source columns.')
    if (not reviewed(spec.get('approval'), date.today()) or spec.get('independenceConfirmed') is not True
            or spec.get('followupConfirmed') is not True):
        raise ValueError('Approve the query, cohort independence and follow-up before extraction.')
    if (spec.get('databaseSha256') != snapshot_hash(database) or spec.get('querySha256') != digest(query)
            or spec.get('mappingAuditSha256') != digest(audit)):
        raise ValueError('Database, query or mapping audit changed after the protocol was created.')
    subgroup = spec.get('subgroup')
    if subgroup is not None and (not isinstance(subgroup, str) or not subgroup.isidentifier()
                                 or subgroup in set(KEYS) | {'patient_group', 'outcome'}):
        raise ValueError('Invalid optional subgroup column.')
    fields = KEYS + ['patient_group', 'outcome'] + ([subgroup] if subgroup else [])
    if query.stat().st_size > 1_000_000:
        raise ValueError('Query is too large.')
    sql = query.read_text(encoding='utf-8-sig')
    written = []
    try:
        with tempfile.TemporaryDirectory(dir=output.parent) as temp:
            staged = Path(temp) / 'cohort.csv'
            with closing(sqlite3.connect(database.resolve().as_uri() + '?mode=ro&immutable=1', uri=True)) as conn:
                conn.set_authorizer(authorize)
                cursor = conn.execute(sql)  # One reviewed SELECT statement only.
                names = [item[0] for item in (cursor.description or [])]
                if len(names) != len(fields) or set(names) != set(fields):
                    raise ValueError('Query must return exactly the canonical columns, patient_group and outcome.')
                with staged.open('x', newline='', encoding='utf-8') as out:
                    writer = csv.DictWriter(out, fieldnames=fields)
                    writer.writeheader()
                    count = 0
                    for values in cursor:
                        count += 1
                        if count > MAX_ROWS:
                            raise ValueError('Cohort exceeds the configured row limit.')
                        row = dict(zip(names, values))
                        group = row['patient_group']
                        if group is None or not str(group).strip():
                            raise ValueError('Every row requires a stable patient group.')
                        message = (reference + '\0' + str(group).strip()).encode('utf-8')
                        row['patient_group'] = hmac.new(key, message, hashlib.sha256).hexdigest()
                        writer.writerow(row)
            _, outcomes, groups, _ = load_cohort(staged, subgroup)
            if (snapshot_hash(database) != spec['databaseSha256'] or digest(query) != spec['querySha256']
                    or digest(audit) != spec['mappingAuditSha256'] or digest(protocol) != protocol_hash):
                raise ValueError('An input changed during extraction.')
            report = {'createdAt': datetime.now(timezone.utc).isoformat(), 'modelId': model,
                      'datasetReference': reference, 'databaseSha256': spec['databaseSha256'],
                      'querySha256': spec['querySha256'], 'mappingAuditSha256': spec['mappingAuditSha256'],
                      'protocolSha256': protocol_hash, 'csvSha256': digest(staged), 'encounters': len(outcomes),
                      'patientGroups': len(set(groups)), 'events': int(outcomes.sum()),
                      'notice': 'Research export based on reviewer attestations. Clinical validity is unverified.'}
            with output.open('xb') as target:
                written.append(output)
                with staged.open('rb') as source:
                    shutil.copyfileobj(source, target)
            with receipt.open('x', encoding='utf-8') as target:
                written.append(receipt)
                json.dump(report, target, indent=2); target.write('\n')
    except BaseException:
        for path in written:
            path.unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('init', 'extract'):
        command = commands.add_parser(name)
        command.add_argument('--database', type=Path, required=True)
        command.add_argument('--query', type=Path, required=True)
        command.add_argument('--audit', type=Path, required=True)
        if name == 'init':
            command.add_argument('--output', type=Path, required=True, help='New draft protocol JSON')
        else:
            command.add_argument('--protocol', type=Path, required=True)
            command.add_argument('--output', type=Path, required=True, help='New pseudonymised CSV')
            command.add_argument('--receipt', type=Path, required=True, help='New aggregate receipt JSON')
    args = parser.parse_args()
    try:
        if args.command == 'init':
            protocol = draft(args.database, args.query, args.audit)
            with args.output.open('x', encoding='utf-8') as out:
                json.dump(protocol, out, indent=2); out.write('\n')
        else:
            key = os.environ.get('RISKLENS_PSEUDONYM_KEY', '').encode('utf-8')
            extract(args.database, args.query, args.audit, args.protocol, args.output, args.receipt, key)
    except (OSError, ValueError, TypeError, KeyError, sqlite3.Error) as exc:
        parser.exit(1, f'Preparation failed: {exc}\n')
    print('Draft protocol created.' if args.command == 'init' else 'Reviewed cohort and receipt created locally.')


if __name__ == '__main__':
    main()
