"""Export a small, identifier-free sample for the RiskLens CSV research screen."""
import argparse
from pathlib import Path

from app.disease_risk import FEATURES
from train_disease_models import prepare


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    data, cohorts = prepare(args.input)
    keys = [field['key'] for field in FEATURES]
    paths = [args.output / f'{name}-example.csv' for name in cohorts]
    if any(path.exists() for path in paths):
        parser.error('Output files already exist. Choose a new output directory.')
    args.output.mkdir(parents=True, exist_ok=True)
    for (name, mask), path in zip(cohorts.items(), paths):
        data.loc[mask, keys].head(25).to_csv(path, index=False)
        print(f'Wrote {path}')


if __name__ == '__main__':
    main()
