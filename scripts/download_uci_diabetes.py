"""Download the UCI Diabetes 130-US Hospitals dataset (CC BY 4.0)."""
import argparse
import hashlib
import io
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

URL = 'https://archive.ics.uci.edu/static/public/296/diabetes+130-us+hospitals+for+years+1999-2008.zip'
ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data/external/uci-diabetes')
    parser.add_argument('--replace', action='store_true', help='Replace existing downloaded files')
    args = parser.parse_args()
    names = ['source.zip', 'diabetic_data.csv', 'IDS_mapping.csv']
    if not args.replace and any((args.output / name).exists() for name in names):
        parser.error('Output files already exist. Use --replace to download again.')
    with urlopen(URL, timeout=60) as response:
        archive = response.read(30_000_001)
    if len(archive) > 30_000_000:
        raise ValueError('Unexpected archive size.')
    with ZipFile(io.BytesIO(archive)) as zipped:
        contents = {name: zipped.read(name) for name in names[1:]}
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / 'source.zip').write_bytes(archive)
    for name, content in contents.items():
        (args.output / name).write_bytes(content)
    print(f'Downloaded to {args.output}. Archive SHA-256 {hashlib.sha256(archive).hexdigest()}')


if __name__ == '__main__':
    main()
