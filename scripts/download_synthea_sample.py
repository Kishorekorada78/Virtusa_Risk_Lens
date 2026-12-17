"""Download the official Synthea 1K CSV sample for RiskLens development."""
import argparse
import csv
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
COMMIT = '0b54a64fa722861f2fdeee824a2b9efa5291747b'
URL = f'https://raw.githubusercontent.com/synthetichealth/synthea-sample-data/{COMMIT}/downloads/synthea_sample_data_csv_apr2020.zip'
SHA256 = '4194b18c11eaedcf0d5d5dd448d8ac9661f14381e2ef9f109215dc42266cd38a'
TABLES = ('patients', 'encounters', 'conditions', 'observations', 'medications', 'procedures')


def install(archive: Path, output: Path):
    if output.exists():
        raise ValueError('Output already exists. Choose a new directory.')
    if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        raise ValueError('Archive checksum does not match the pinned official sample.')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / 'sample'
        stage.mkdir()
        counts = {}
        with ZipFile(archive) as zipped:
            for table in TABLES:
                name = f'csv/{table}.csv'
                entry = zipped.getinfo(name)
                if entry.file_size > 100_000_000:
                    raise ValueError(f'Unexpected size for {table}.')
                path = stage / f'{table}.csv'
                with zipped.open(entry) as source, path.open('xb') as target:
                    shutil.copyfileobj(source, target)
                with path.open(encoding='utf-8-sig', newline='') as stream:
                    reader = csv.reader(stream)
                    next(reader)
                    counts[table] = sum(1 for _ in reader)
        (stage / 'SOURCE.md').write_text(
            '# Synthea synthetic sample\n\n'
            'Source: [official Synthea sample data](https://github.com/synthetichealth/synthea-sample-data).\n\n'
            f'Archive: April 2020 CSV sample, commit `{COMMIT}`.\n\n'
            f'Archive SHA-256: `{SHA256}`.\n\n'
            'All records are simulated. The CSV tables are relational and require transformation before RiskLens scoring.\n\n'
            'Citation: [Walonoski et al., JAMIA 2018](https://doi.org/10.1093/jamia/ocx079).\n', encoding='utf-8')
        stage.rename(output)
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data/external/Sample Patient data')
    parser.add_argument('--archive', type=Path, help='Use an existing official archive instead of downloading')
    args = parser.parse_args()
    try:
        with tempfile.TemporaryDirectory() as temp:
            archive = args.archive or Path(temp) / 'sample.zip'
            if args.archive is None:
                curl = shutil.which('curl.exe') or shutil.which('curl')
                if not curl:
                    raise ValueError('curl is required for downloading.')
                subprocess.run([curl, '--fail', '--silent', '--show-error', '--location', '--max-time', '120',
                                '--output', str(archive), URL], check=True, timeout=130)
            counts = install(archive, args.output)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as exc:
        parser.exit(1, f'Download failed: {exc}\n')
    print('Saved to', args.output)
    for table, count in counts.items():
        print(f'{table}: {count} rows')


if __name__ == '__main__':
    main()
