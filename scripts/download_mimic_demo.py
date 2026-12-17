"""Download public MIMIC-IV demo tables for local feasibility research."""
import argparse
import gzip
import hashlib
import io
from pathlib import Path
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://physionet.org/files/mimic-iv-demo/2.2/hosp/'
TABLES = ('admissions', 'patients', 'diagnoses_icd')
SHA256 = {
    'admissions': '910b9f160ffdf1e08ea673585393f347c773ccc87d66875c627584a903ae8493',
    'patients': '59dcc6cd8450ddf03ad32cc7d76e41caa4c9633541715987f590c74835cf6fae',
    'diagnoses_icd': '958565670c0b3903c0c12825366dc2bae8561d2d55f16feac0c949dd630ed3e4',
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'data/external/mimic-iv-demo-2.2')
    args = parser.parse_args()
    if any((args.output / f'{name}.csv.gz').exists() for name in TABLES):
        parser.error('Output tables already exist. Choose a new output directory.')
    curl = shutil.which('curl.exe') or shutil.which('curl')
    if not curl:
        parser.error('curl is required to download the public tables.')

    def fetch(name):
        content = subprocess.run([curl, '--fail', '--silent', '--show-error', '--location',
                                  '--max-time', '60', '--retry', '2', '--max-filesize', '20000000',
                                  BASE + name + '.csv.gz'], capture_output=True, check=True, timeout=200).stdout
        if hashlib.sha256(content).hexdigest() != SHA256[name]:
            raise ValueError(f'Checksum mismatch for {name}.')
        with gzip.GzipFile(fileobj=io.BytesIO(content)) as stream:
            while stream.read(1024 * 1024):
                pass  # Check gzip integrity before writing.
        return name, content

    with ThreadPoolExecutor(max_workers=3) as pool:
        downloaded = dict(pool.map(fetch, TABLES))
    args.output.mkdir(parents=True, exist_ok=True)
    for name, content in downloaded.items():
        with (args.output / f'{name}.csv.gz').open('xb') as out:
            out.write(content)
    for name, content in downloaded.items():
        print(name, hashlib.sha256(content).hexdigest())
    print('Downloaded public demo tables to', args.output)
    print('Source: https://doi.org/10.13026/dp1f-ex47')


if __name__ == '__main__':
    main()
