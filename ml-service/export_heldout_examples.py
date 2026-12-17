"""Export identifier-free held-out UCI encounter samples and research estimates."""
import argparse
from pathlib import Path

import pandas as pd
from sklearn.model_selection import GroupShuffleSplit

from app.disease_risk import DiseaseRiskRegistry, FEATURES, SPECS
from train_disease_models import prepare


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--rows', type=int, default=25)
    args = parser.parse_args()
    if not 1 <= args.rows <= 250:
        parser.error('--rows must be between 1 and 250.')
    paths = [args.output / f'{key}-{suffix}.csv' for key in SPECS for suffix in ('inputs', 'results')]
    if any(path.exists() for path in paths):
        parser.error('Output files already exist. Choose a new output directory.')
    data, cohorts = prepare(args.input)
    _, test = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
                   .split(data, groups=data['patient_nbr']))
    registry = DiseaseRiskRegistry()
    registry.load()
    if any(key not in registry.models for key in SPECS):
        raise RuntimeError('All three trained disease models must be available.')
    keys = [field['key'] for field in FEATURES]
    args.output.mkdir(parents=True, exist_ok=True)
    for key in SPECS:
        sample = data.iloc[test[cohorts[key].iloc[test].to_numpy(dtype=bool)]].head(args.rows)
        inputs = sample[keys]
        results = []
        for number, values in enumerate(inputs.to_dict('records'), start=1):
            estimate = registry.score(key, values)
            results.append({'row_number': number, 'score_out_of_100': estimate['score'],
                            'probability': estimate['probability'], 'model_version': estimate['version'],
                            'observed_readmission_under_30_days': int(sample.iloc[number - 1]['readmitted'] == '<30')})
        inputs.to_csv(args.output / f'{key}-inputs.csv', index=False)
        pd.DataFrame(results).to_csv(args.output / f'{key}-results.csv', index=False)
        print(f'{key}: {len(results)} encounters scored')


if __name__ == '__main__':
    main()
