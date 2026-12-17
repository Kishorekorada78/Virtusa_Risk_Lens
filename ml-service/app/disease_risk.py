"""Research models for readmission after discharge. Models never receive patient IDs."""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

ARTIFACT_DIR = Path(os.environ.get('DISEASE_MODEL_DIR', Path(__file__).resolve().parent.parent / 'artifacts' / 'disease'))
AGE_BANDS = [f'[{n}-{n + 10})' for n in range(0, 100, 10)]
FEATURES = [
    {'key': 'age', 'label': 'Age band', 'kind': 'choice', 'options': AGE_BANDS},
    {'key': 'number_inpatient', 'label': 'Inpatient visits in prior year', 'kind': 'number', 'min': 0, 'max': 100},
    {'key': 'number_emergency', 'label': 'Emergency visits in prior year', 'kind': 'number', 'min': 0, 'max': 100},
    {'key': 'number_outpatient', 'label': 'Outpatient visits in prior year', 'kind': 'number', 'min': 0, 'max': 200},
    {'key': 'time_in_hospital', 'label': 'Current stay (days)', 'kind': 'number', 'min': 1, 'max': 14},
    {'key': 'num_lab_procedures', 'label': 'Lab procedures during stay', 'kind': 'number', 'min': 0, 'max': 200},
    {'key': 'num_medications', 'label': 'Medications during stay', 'kind': 'number', 'min': 0, 'max': 100},
    {'key': 'number_diagnoses', 'label': 'Number of diagnoses', 'kind': 'number', 'min': 0, 'max': 30},
    {'key': 'A1Cresult', 'label': 'HbA1c result', 'kind': 'choice', 'options': ['not_recorded', 'Norm', '>7', '>8']},
]
SPECS = {
    'type1_diabetes': {'label': 'Type 1 diabetes', 'cohort': 'Hospital encounters coded as type 1 diabetes'},
    'type2_diabetes': {'label': 'Type 2 diabetes', 'cohort': 'Hospital encounters coded as type 2 or unspecified diabetes'},
    'hypertension': {'label': 'Hypertension', 'cohort': 'Hospital encounters with hypertension and diabetes; not a general hypertension population'},
}
OUTCOME = 'Recorded readmission in under 30 days after discharge'


def validate_features(values: dict[str, Any]) -> dict[str, Any]:
    if set(values) != {f['key'] for f in FEATURES}:
        raise ValueError('Provide exactly the listed clinical fields.')
    for field in FEATURES:
        value = values[field['key']]
        if field['kind'] == 'choice':
            if value not in field['options']:
                raise ValueError(f"Invalid {field['label']}.")
        elif isinstance(value, bool) or not isinstance(value, int) or not field['min'] <= value <= field['max']:
            raise ValueError(f"{field['label']} must be a whole number from {field['min']} to {field['max']}.")
    return values


class DiseaseRiskRegistry:
    def __init__(self, directory: Path = ARTIFACT_DIR) -> None:
        self.directory = directory
        self.models: dict[str, Any] = {}
        self.reports: dict[str, Any] = {}

    def load(self) -> None:
        # Only load locally generated, trusted artifacts.
        for key in SPECS:
            model_path = self.directory / f'{key}.joblib'
            report_path = self.directory / f'{key}.json'
            if model_path.exists() and report_path.exists():
                self.models[key] = joblib.load(model_path)
                self.reports[key] = json.loads(report_path.read_text(encoding='utf-8'))

    def catalog(self) -> dict[str, Any]:
        return {'features': FEATURES, 'models': [
            {'id': key, **spec, 'available': key in self.models, 'outcome': OUTCOME,
             'report': self.reports.get(key)} for key, spec in SPECS.items()
        ]}

    def score(self, key: str, values: dict[str, Any]) -> dict[str, Any]:
        if key not in SPECS:
            raise ValueError('Unknown disease model.')
        if key not in self.models:
            raise LookupError('This model has not been trained yet.')
        values = validate_features(values)
        pipeline = self.models[key]
        frame = pd.DataFrame([values])
        probability = float(pipeline.predict_proba(frame)[0, 1])
        prep = pipeline.named_steps['prep']
        classifier = pipeline.named_steps['classifier']
        transformed = prep.transform(frame)[0]
        contributions = transformed * classifier.coef_[0]
        names = prep.get_feature_names_out()
        grouped: dict[str, float] = {}
        for name, contribution in zip(names, contributions):
            # ColumnTransformer prefixes numeric fields and one-hot categories.
            raw = name.split('__', 1)[-1]
            field = next((f for f in FEATURES if raw == f['key'] or raw.startswith(f"{f['key']}_")), None)
            if field:
                grouped[field['label']] = grouped.get(field['label'], 0.0) + float(contribution)
        factors = [{'label': label, 'direction': 'raises' if value > 0 else 'lowers'}
                   for label, value in sorted(grouped.items(), key=lambda item: abs(item[1]), reverse=True)[:4]
                   if abs(value) > 1e-6]
        return {'modelId': key, 'label': SPECS[key]['label'], 'outcome': OUTCOME,
                'score': round(probability * 100), 'probability': round(probability, 4),
                'factors': factors, 'cohort': SPECS[key]['cohort'],
                'version': self.reports[key]['version'],
                'notice': 'Research estimate from historical data. Clinical use requires independent validation.'}
