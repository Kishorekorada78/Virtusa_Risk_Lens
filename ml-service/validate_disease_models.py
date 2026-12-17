"""Evaluate a frozen RiskLens model on a separately sourced, labelled cohort.

Reports aggregate statistics only. The caller must establish cohort independence,
eligibility and outcome follow-up before running this research evaluation.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score

from app.disease_risk import ARTIFACT_DIR, FEATURES, SPECS, validate_features

KEYS = [field['key'] for field in FEATURES]
MIN_GROUP = 20


def load_cohort(path: Path, subgroup: str | None) -> tuple[pd.DataFrame, np.ndarray, np.ndarray, pd.Series | None]:
    data = pd.read_csv(path, dtype=str, keep_default_na=False)
    required = set(KEYS) | {'patient_group', 'outcome'} | ({subgroup} if subgroup else set())
    if set(data.columns) != required or len(data.columns) != len(required):
        raise ValueError('CSV columns must match the clinical fields, patient_group, outcome and the optional subgroup exactly.')
    if data.empty or data['patient_group'].str.strip().eq('').any():
        raise ValueError('Provide at least one row and a pseudonymous patient_group on every row.')
    if not data['outcome'].isin(['0', '1']).all() or data['outcome'].nunique() != 2:
        raise ValueError('outcome must contain both 0 and 1, with complete follow-up.')
    rows = []
    for i, row in enumerate(data[KEYS].to_dict('records'), start=1):
        try:
            for field in FEATURES:
                if field['kind'] == 'number':
                    value = row[field['key']]
                    if not value.isascii() or not value.isdigit():
                        raise ValueError('Expected a whole number.')
                    row[field['key']] = int(value)
            rows.append(validate_features(row))
        except (ValueError, TypeError) as exc:
            raise ValueError(f'Invalid clinical fields at data row {i}.') from exc
    return (pd.DataFrame(rows, columns=KEYS), data['outcome'].astype(int).to_numpy(),
            data['patient_group'].str.strip().to_numpy(), data[subgroup].str.strip() if subgroup else None)


def metrics(y: np.ndarray, p: np.ndarray, weights: np.ndarray | None = None) -> dict:
    avg = lambda v: float(np.average(v, weights=weights))
    both = len(np.unique(y if weights is None else y[weights > 0])) == 2
    return {'rocAuc': float(roc_auc_score(y, p, sample_weight=weights)) if both else None,
            'averagePrecision': float(average_precision_score(y, p, sample_weight=weights)) if both else None,
            'brier': float(brier_score_loss(y, p, sample_weight=weights)),
            'meanPredicted': avg(p), 'observedRate': avg(y)}


def calibration(y: np.ndarray, p: np.ndarray) -> list[dict]:
    # Equal-width bins include counts so sparse regions remain visible.
    bins = np.minimum((p * 10).astype(int), 9)
    return [{'lower': i / 10, 'upper': (i + 1) / 10, 'count': int((bins == i).sum()),
             'meanPredicted': float(p[bins == i].mean()), 'observedRate': float(y[bins == i].mean())}
            for i in range(10) if (bins == i).any()]


def bootstrap(y: np.ndarray, p: np.ndarray, groups: np.ndarray, repeats: int) -> dict:
    unique, inverse = np.unique(groups, return_inverse=True)
    if len(unique) < 2 or repeats == 0:
        return {'requested': repeats, 'valid': 0, 'intervals95': {}}
    rng = np.random.default_rng(42)
    values = {key: [] for key in ('rocAuc', 'averagePrecision', 'brier')}
    for _ in range(repeats):
        counts = np.bincount(rng.integers(0, len(unique), size=len(unique)), minlength=len(unique))
        result = metrics(y, p, counts[inverse])
        if result['rocAuc'] is not None:
            for key in values:
                values[key].append(result[key])
    return {'requested': repeats, 'valid': len(values['rocAuc']),
            'intervals95': {key: [float(v) for v in np.percentile(vals, [2.5, 97.5])]
                            for key, vals in values.items() if vals}}


def evaluate(path: Path, model_id: str, source: str, subgroup: str | None = None,
             repeats: int = 200, artifact_dir: Path = ARTIFACT_DIR, *, independence_confirmed: bool = False) -> dict:
    if not independence_confirmed:
        raise ValueError('Confirm cohort independence, eligibility and complete outcome follow-up first.')
    if model_id not in SPECS or not source.strip() or not 0 <= repeats <= 2000:
        raise ValueError('Provide a supported model, source description and 0–2000 bootstrap repeats.')
    if subgroup in set(KEYS) | {'patient_group', 'outcome'}:
        raise ValueError('Use a separate optional subgroup column.')
    x, y, groups, strata = load_cohort(path, subgroup)
    artifact = artifact_dir / f'{model_id}.joblib'
    metadata = json.loads((artifact_dir / f'{model_id}.json').read_text(encoding='utf-8'))
    # Load only locally trusted model artifacts. No fitting or model updates occur.
    model = joblib.load(artifact)
    p = model.predict_proba(x)[:, 1]
    if not np.isfinite(p).all() or (p < 0).any() or (p > 1).any():
        raise ValueError('Model returned invalid probabilities.')
    report = {'createdAt': datetime.now(timezone.utc).isoformat(), 'modelId': model_id,
              'modelVersion': metadata['version'], 'artifactSha256': hashlib.sha256(artifact.read_bytes()).hexdigest(),
              'source': source, 'independence': 'Caller attested; not verified by software',
              'outcome': metadata['outcome'], 'encounters': len(y), 'patientGroups': len(np.unique(groups)),
              'events': int(y.sum()), 'metrics': metrics(y, p), 'calibrationBins': calibration(y, p),
              'bootstrap': bootstrap(y, p, groups, repeats), 'subgroups': [],
              'limitations': ['Research evaluation only. Eligibility, independence and outcome capture require review.',
                              'Small subgroup results are suppressed; uncertainty may be substantial.']}
    if strata is not None:
        for label in sorted(strata.unique()):
            mask = strata.eq(label).to_numpy()
            # Avoid displaying small groups or rare event counts.
            if not label.strip() or len(np.unique(groups[mask])) < MIN_GROUP or min(int(y[mask].sum()), int((1-y[mask]).sum())) < 5:
                continue
            report['subgroups'].append({'label': label, 'encounters': int(mask.sum()),
                                        'events': int(y[mask].sum()), 'metrics': metrics(y[mask], p[mask])})
        report['subgroupSuppression'] = 'Blank groups, fewer than 20 patient groups, or fewer than 5 events/non-events are omitted.'
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--model', choices=sorted(SPECS), required=True)
    parser.add_argument('--source', required=True, help='Non-identifying description of the external cohort')
    parser.add_argument('--confirm-independent-cohort', action='store_true', required=True,
                        help='Attest that eligibility, independence and complete follow-up were checked')
    parser.add_argument('--subgroup', help='Optional non-identifying subgroup column')
    parser.add_argument('--bootstrap', type=int, default=200)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.exists():
        parser.error('Output already exists. Choose a new report path.')
    try:
        report = evaluate(args.input, args.model, args.source, args.subgroup, args.bootstrap,
                          independence_confirmed=args.confirm_independent_cohort)
        with args.output.open('x', encoding='utf-8') as out:
            json.dump(report, out, indent=2, allow_nan=False)
            out.write('\n')
    except (ValueError, OSError, KeyError) as exc:
        parser.exit(1, f'Evaluation failed: {exc}\n')
    print(f'Aggregate report written to {args.output}')


if __name__ == '__main__':
    main()
