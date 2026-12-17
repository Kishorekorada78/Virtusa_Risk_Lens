"""Remove member IDs from synthetic RiskLens fixtures for Disease risk analysis."""
import argparse
import csv
from pathlib import Path
import tempfile

from convert_synthea_risklens import FIELDS, SOURCE


def export(source, output):
    if output.exists():
        raise ValueError('Output already exists. Choose a new directory.')
    files = sorted(source.glob('*.csv'))
    if not files:
        raise ValueError('No CSV files found.')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / 'export'
        stage.mkdir()
        for file in files:
            with file.open(encoding='utf-8-sig', newline='') as src:
                reader = csv.DictReader(src)
                if reader.fieldnames != list(FIELDS):
                    raise ValueError(f'Unexpected headers in {file.name}.')
                records = list(reader)
            if not 1 <= len(records) <= 250:
                raise ValueError(f'Expected 1–250 rows in {file.name}.')
            with (stage / file.name).open('x', encoding='utf-8', newline='') as dst:
                writer = csv.DictWriter(dst, fieldnames=FIELDS[1:], extrasaction='ignore')
                writer.writeheader()
                writer.writerows(records)
        (stage / 'README.md').write_text(
            '# Disease risk analysis fixtures\n\n'
            'Synthetic software tests only. Choose the matching cohort and upload one CSV on '
            '**Disease risk analysis**. IDs have been removed. Results are numbered by input row. '
            'Home discharge is assumed for the synthetic scenario and cannot be verified from '
            'the Synthea tables. These files cannot establish clinical accuracy. '
            'See the source folder README for mapping and provenance.\n', encoding='utf-8')
        stage.rename(output)
    return [file.name for file in files]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=SOURCE / 'RiskLens CSV')
    parser.add_argument('--output', type=Path, default=SOURCE / 'Disease risk analysis CSV')
    args = parser.parse_args()
    try:
        for name in export(args.input, args.output):
            print(name)
    except (OSError, ValueError) as exc:
        parser.exit(1, f'Export failed: {exc}\n')
