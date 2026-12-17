from datetime import date, timedelta

import pytest

from audit_mimic_mapping import MAPPINGS, audit, review_template, reviewed


def test_schema_and_review_are_both_required(tmp_path):
    columns = {}
    for requirements, _ in MAPPINGS.values():
        for requirement in requirements:
            table, column = requirement.split('.')
            columns.setdefault(table, set()).add(column)
    for table, fields in columns.items():
        (tmp_path / f'{table}.csv').write_text(','.join(sorted(fields)) + '\n', encoding='utf-8')
    template = review_template('type2_diabetes', 'test-v1')
    assert not audit(tmp_path, 'type2_diabetes', 'test-v1', template)['reviewComplete']
    for entry in template['checks'].values():
        entry.update(approved=True, reviewer='Test reviewer', reviewedOn='2024-01-01', evidence='Test protocol')
    assert audit(tmp_path, 'type2_diabetes', 'test-v1', template)['reviewComplete']
    with pytest.raises(ValueError, match='must match'):
        audit(tmp_path, 'type1_diabetes', 'test-v1', template)
    (tmp_path / 'outpatient_visits.csv').unlink()
    report = audit(tmp_path, 'type2_diabetes', 'test-v1', template)
    assert not report['reviewComplete']
    assert next(c for c in report['checks'] if c['field'] == 'number_outpatient')['status'] == 'source_unavailable'


def test_future_review_is_not_accepted():
    today = date.today()
    entry = {'approved': True, 'reviewer': 'Reviewer', 'evidence': 'Protocol',
             'reviewedOn': (today + timedelta(days=1)).isoformat()}
    assert not reviewed(entry, today)
