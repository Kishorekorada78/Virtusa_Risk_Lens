"""Stage explicitly selected local MIMIC CSV tables into a new SQLite file."""
import argparse
from contextlib import closing
import csv
import gzip
from pathlib import Path
import re
import sqlite3

IDENTIFIER = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*$')
ALLOWED = {'admissions', 'patients', 'diagnoses_icd', 'labevents', 'd_labitems', 'emar',
           'emar_detail', 'prescriptions', 'edstays', 'outpatient_visits'}


def stage(root: Path, tables: list[str], output: Path) -> None:
    if not tables or len(set(tables)) != len(tables) or set(tables) - ALLOWED:
        raise ValueError('Choose unique supported tables.')
    paths = {}
    for table in tables:
        candidates = [folder / (table + suffix) for folder in (root, root / 'hosp', root / 'ed')
                      for suffix in ('.csv.gz', '.csv')]
        paths[table] = next((path for path in candidates if path.is_file()), None)
        if paths[table] is None:
            raise ValueError(f'Missing table {table}.')
    # Reserve the destination exclusively before SQLite opens it.
    with output.open('xb'):
        pass
    try:
        with closing(sqlite3.connect(output)) as db, db:
            for table, path in paths.items():
                opener = gzip.open if path.name.endswith('.gz') else open
                with opener(path, 'rt', encoding='utf-8-sig', newline='') as source:
                    reader = csv.reader(source)
                    fields = next(reader, [])
                    if not fields or len(set(fields)) != len(fields) or not all(IDENTIFIER.fullmatch(f) for f in fields):
                        raise ValueError(f'Invalid column names in {table}.')
                    quoted = ','.join('"' + f + '" TEXT' for f in fields)
                    db.execute(f'CREATE TABLE "{table}" ({quoted})')
                    insert = f'INSERT INTO "{table}" VALUES ({",".join("?" for _ in fields)})'
                    batch = []
                    for row in reader:
                        if len(row) != len(fields):
                            raise ValueError(f'Invalid row width in {table}.')
                        batch.append(row)
                        if len(batch) == 5000:
                            db.executemany(insert, batch); batch.clear()
                    if batch:
                        db.executemany(insert, batch)
                    for key in ('subject_id', 'hadm_id', 'itemid'):
                        if key in fields:
                            db.execute(f'CREATE INDEX "idx_{table}_{key}" ON "{table}" ("{key}")')
    except BaseException:
        output.unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--tables', nargs='+', choices=sorted(ALLOWED), required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    try:
        stage(args.input, args.tables, args.output)
    except (OSError, ValueError, sqlite3.Error) as exc:
        parser.exit(1, f'Staging failed: {exc}\n')
    print('Local SQLite staging file created.')


if __name__ == '__main__':
    main()
