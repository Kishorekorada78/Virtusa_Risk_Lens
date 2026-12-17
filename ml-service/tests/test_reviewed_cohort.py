import csv
import json
import sqlite3
from contextlib import closing

import pytest

from prepare_reviewed_cohort import draft, extract
from audit_mimic_mapping import MAPPINGS
from stage_mimic_sqlite import stage
from validate_disease_models import KEYS


def setup_inputs(tmp_path):
    database, query, audit, protocol = [tmp_path / name for name in ('source.sqlite', 'query.sql', 'audit.json', 'protocol.json')]
    with closing(sqlite3.connect(database)) as db, db:
        db.execute('CREATE TABLE reviewed (age TEXT, number_inpatient TEXT, number_emergency TEXT, '
                   'number_outpatient TEXT, time_in_hospital TEXT, num_lab_procedures TEXT, '
                   'num_medications TEXT, number_diagnoses TEXT, A1Cresult TEXT, patient_group TEXT, outcome TEXT)')
        for i in range(4):
            db.execute('INSERT INTO reviewed VALUES (?,?,?,?,?,?,?,?,?,?,?)',
                       ('[60-70)', '1', '0', '2', '4', '30', '12', '7', 'not_recorded', f'raw-{i // 2}', str(i % 2)))
    query.write_text('SELECT ' + ','.join(KEYS + ['patient_group', 'outcome']) + ' FROM reviewed', encoding='utf-8')
    review = {'approved': True, 'reviewer': 'Test reviewer', 'reviewedOn': '2024-01-01', 'evidence': 'Synthetic test'}
    audit.write_text(json.dumps({'modelId': 'type2_diabetes', 'datasetReference': 'synthetic-test-v1',
                                 'reviewComplete': True, 'checks': [
                                     {'field': field, 'status': 'reviewed', 'missingColumns': [], 'review': review}
                                     for field in MAPPINGS]}), encoding='utf-8')
    spec = draft(database, query, audit)
    protocol.write_text(json.dumps(spec), encoding='utf-8')
    return database, query, audit, protocol, spec


def approve(protocol, spec):
    spec.update(approval={'approved': True, 'reviewer': 'Test reviewer', 'reviewedOn': '2024-01-01',
                          'evidence': 'Synthetic test protocol'}, independenceConfirmed=True, followupConfirmed=True)
    protocol.write_text(json.dumps(spec), encoding='utf-8')


def test_export_requires_review_and_pseudonymises(tmp_path):
    database, query, audit, protocol, spec = setup_inputs(tmp_path)
    output, receipt = tmp_path / 'out.csv', tmp_path / 'receipt.json'
    with pytest.raises(ValueError, match='Approve the query'):
        extract(database, query, audit, protocol, output, receipt, b'x' * 32)
    approve(protocol, spec)
    extract(database, query, audit, protocol, output, receipt, b'x' * 32)
    with output.open(newline='', encoding='utf-8') as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 4 and rows[0]['patient_group'] == rows[1]['patient_group']
    assert rows[0]['patient_group'] != rows[2]['patient_group'] and 'raw-' not in output.read_text()
    assert json.loads(receipt.read_text())['events'] == 2
    with pytest.raises(ValueError, match='distinct new files'):
        extract(database, query, audit, protocol, output, receipt, b'x' * 32)


def test_changed_query_and_incomplete_audit_are_blocked(tmp_path):
    database, query, audit, protocol, spec = setup_inputs(tmp_path)
    approve(protocol, spec)
    query.write_text('DELETE FROM reviewed', encoding='utf-8')
    with pytest.raises(ValueError, match='changed'):
        extract(database, query, audit, protocol, tmp_path / 'out.csv', tmp_path / 'receipt.json', b'x' * 32)
    spec = draft(database, query, audit)
    approve(protocol, spec)
    with pytest.raises(sqlite3.DatabaseError):
        extract(database, query, audit, protocol, tmp_path / 'out.csv', tmp_path / 'receipt.json', b'x' * 32)
    with closing(sqlite3.connect(database)) as db:
        assert db.execute('SELECT COUNT(*) FROM reviewed').fetchone()[0] == 4
    audit.write_text(json.dumps({'modelId': 'type2_diabetes', 'datasetReference': 'synthetic-test-v1',
                                 'reviewComplete': False}), encoding='utf-8')
    spec = draft(database, query, audit)
    approve(protocol, spec)
    with pytest.raises(ValueError, match='complete mapping review'):
        extract(database, query, audit, protocol, tmp_path / 'out.csv', tmp_path / 'receipt.json', b'x' * 32)


def test_staging_is_local_and_refuses_overwrite(tmp_path):
    (tmp_path / 'admissions.csv').write_text('subject_id,hadm_id\n1,2\n', encoding='utf-8')
    output = tmp_path / 'stage.sqlite'
    stage(tmp_path, ['admissions'], output)
    with closing(sqlite3.connect(output)) as db:
        assert db.execute('SELECT subject_id FROM admissions').fetchone()[0] == '1'
    with pytest.raises(FileExistsError):
        stage(tmp_path, ['admissions'], output)
