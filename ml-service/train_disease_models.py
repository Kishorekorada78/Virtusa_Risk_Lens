"""Train research-only readmission models from the UCI Diabetes 130 dataset.

Run from ml-service with --input pointing to the extracted diabetic_data.csv.
Patient groups are split before preprocessing. No identifiers enter the models.
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.disease_risk import AGE_BANDS, FEATURES, OUTCOME, SPECS

NUMERIC = [f['key'] for f in FEATURES if f['kind'] == 'number']
CATEGORICAL = [f['key'] for f in FEATURES if f['kind'] == 'choice']


def prepare(path: Path) -> tuple[pd.DataFrame, dict[str, pd.Series]]:
    data = pd.read_csv(path, dtype={f'diag_{i}': 'string' for i in range(1, 4)})
    # Restrict to discharge home, including home health and home IV care.
    # Exclude transfers, deaths and hospice to define a consistent discharge point.
    data = data[data['discharge_disposition_id'].isin([1, 6, 8])].copy()
    data = data[data['readmitted'].isin(['<30', '>30', 'NO'])].copy()
    data['A1Cresult'] = data['A1Cresult'].where(data['A1Cresult'].isin(['Norm', '>7', '>8']), 'not_recorded')
    valid = data['age'].isin(AGE_BANDS) & data['patient_nbr'].notna()
    for field in FEATURES:
        if field['kind'] == 'number':
            valid &= data[field['key']].between(field['min'], field['max'])
    data = data[valid].reset_index(drop=True)
    codes = data[[f'diag_{i}' for i in range(1, 4)]].fillna('').apply(
        lambda col: col.str.replace('.', '', regex=False).str.strip())
    type1 = codes.apply(lambda col: col.str.fullmatch(r'250\d[13]', na=False)).any(axis=1)
    type2 = codes.apply(lambda col: col.str.fullmatch(r'250\d[02]', na=False)).any(axis=1)
    hypertension = codes.apply(lambda col: col.str.fullmatch(r'40[1-5]\d*', na=False)).any(axis=1)
    return data, {'type1_diabetes': type1 & ~type2, 'type2_diabetes': type2 & ~type1,
                  'hypertension': hypertension}


def train(path: Path, output: Path) -> None:
    data, cohorts = prepare(path)
    groups = data['patient_nbr']
    train_val, test = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42).split(data, groups=groups))
    train_rel, val_rel = next(GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=43)
                             .split(data.iloc[train_val], groups=groups.iloc[train_val]))
    splits = {'train': train_val[train_rel], 'validation': train_val[val_rel], 'test': test}
    output.mkdir(parents=True, exist_ok=True)
    for key in SPECS:
        indices = {name: idx[cohorts[key].iloc[idx].to_numpy(dtype=bool)] for name, idx in splits.items()}
        if any(len(idx) == 0 or data.iloc[idx]['readmitted'].eq('<30').nunique() < 2 for idx in indices.values()):
            raise ValueError(f'Insufficient outcomes for {key}.')
        X = data[NUMERIC + CATEGORICAL]
        y = data['readmitted'].eq('<30').astype(int)
        prep = ColumnTransformer([
            ('numeric', StandardScaler(), NUMERIC),
            ('category', OneHotEncoder(handle_unknown='ignore', sparse_output=False), CATEGORICAL),
        ])
        model = Pipeline([('prep', prep), ('classifier', LogisticRegression(max_iter=1000, random_state=42))])
        model.fit(X.iloc[indices['train']], y.iloc[indices['train']])
        metrics = {}
        for name in ['validation', 'test']:
            idx = indices[name]
            actual = y.iloc[idx]
            prob = model.predict_proba(X.iloc[idx])[:, 1]
            metrics[name] = {'encounters': len(idx), 'events': int(actual.sum()),
                             'rocAuc': round(float(roc_auc_score(actual, prob)), 4),
                             'prAuc': round(float(average_precision_score(actual, prob)), 4),
                             'brier': round(float(brier_score_loss(actual, prob)), 4)}
        report = {'version': f'uci-{key}-readmission-v1', 'source': 'UCI Diabetes 130-US Hospitals (1999–2008)',
                  'outcome': OUTCOME, 'trainedAt': datetime.now(timezone.utc).isoformat(),
                  'trainEncounters': len(indices['train']), 'metrics': metrics,
                  'limitations': ['Historical US hospital encounters; patient-group split, no external validation.',
                                  'Type 2 codes include unspecified diabetes type.',
                                  'Hypertension cohort also has diabetes and may overlap diabetes cohorts.',
                                  'Readmission capture is limited to the source data.']}
        joblib.dump(model, output / f'{key}.joblib')
        (output / f'{key}.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        print(key, json.dumps(metrics['test']))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parent / 'artifacts' / 'disease')
    args = parser.parse_args()
    train(args.input, args.output)
