import json
import subprocess
import sys
from pathlib import Path

import pandas as pd
import pytest

from validate_disease_models import evaluate, KEYS


def fixture_csv(path):
    base = {'age': '[60-70)', 'number_inpatient': 1, 'number_emergency': 0,
            'number_outpatient': 2, 'time_in_hospital': 4, 'num_lab_procedures': 30,
            'num_medications': 12, 'number_diagnoses': 7, 'A1Cresult': 'not_recorded'}
    rows = [{**base, 'patient_group': f'group-{i // 2}', 'outcome': str(i % 2),
             'region': 'A' if i < 60 else 'B', 'number_inpatient': i % 4} for i in range(120)]
    pd.DataFrame(rows, columns=KEYS + ['patient_group', 'outcome', 'region']).to_csv(path, index=False)


def test_frozen_model_evaluation(tmp_path):
    path = tmp_path / 'synthetic.csv'
    fixture_csv(path)
    with pytest.raises(ValueError, match='Confirm cohort'):
        evaluate(path, 'type1_diabetes', 'Synthetic test', 'region', 5)
    result = evaluate(path, 'type1_diabetes', 'Synthetic test', 'region', 5, independence_confirmed=True)
    assert result['encounters'] == 120 and result['patientGroups'] == 60
    assert result['events'] == 60 and 0 <= result['metrics']['rocAuc'] <= 1
    assert result['bootstrap']['valid'] == 5 and len(result['subgroups']) == 2
    assert result['calibrationBins'] and 'group-0' not in json.dumps(result)
    assert len(result['artifactSha256']) == 64


def test_rejects_incomplete_and_invalid_data(tmp_path):
    path = tmp_path / 'bad.csv'
    fixture_csv(path)
    data = pd.read_csv(path, dtype=str)
    data.loc[0, 'number_inpatient'] = '-1'
    data.to_csv(path, index=False)
    with pytest.raises(ValueError, match='Invalid clinical fields'):
        evaluate(path, 'type1_diabetes', 'Synthetic test', 'region', 0, independence_confirmed=True)
    data.loc[0, 'number_inpatient'] = '1'
    data.loc[0, 'outcome'] = ''
    data.to_csv(path, index=False)
    with pytest.raises(ValueError, match='outcome must contain'):
        evaluate(path, 'type1_diabetes', 'Synthetic test', 'region', 0, independence_confirmed=True)


def test_cli_writes_aggregate_report_without_overwriting(tmp_path):
    path, output = tmp_path / 'synthetic.csv', tmp_path / 'report.json'
    fixture_csv(path)
    script = Path(__file__).resolve().parents[1] / 'validate_disease_models.py'
    command = [sys.executable, str(script), '--input', str(path), '--model', 'type2_diabetes',
               '--source', 'Synthetic test only', '--subgroup', 'region', '--bootstrap', '0', '--output', str(output)]
    assert subprocess.run(command, capture_output=True).returncode != 0
    assert not output.exists()
    subprocess.run(command + ['--confirm-independent-cohort'], check=True, capture_output=True)
    report = json.loads(output.read_text(encoding='utf-8'))
    assert report['modelId'] == 'type2_diabetes' and report['bootstrap']['valid'] == 0
    assert subprocess.run(command + ['--confirm-independent-cohort'], capture_output=True).returncode != 0
