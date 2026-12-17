"""Check MIMIC table schemas and record human review of proposed model mappings.

This reads headers only. It never scores patients or certifies clinical readiness.
"""
import argparse
import csv
from datetime import date, datetime, timezone
import gzip
import json
from pathlib import Path

from app.disease_risk import SPECS

# Table names outside the standard hospital module are explicitly identified in the notes.
MAPPINGS = {
    'age': (['patients.subject_id', 'patients.anchor_age', 'patients.anchor_year', 'admissions.admittime', 'admissions.subject_id'],
            'Estimate age at admission from shifted anchor year; ages over 89 are masked. Review age bands.'),
    'number_inpatient': (['admissions.subject_id', 'admissions.admittime', 'admissions.dischtime'],
                         'Count prior-year inpatient stays. Verify observation history and overlap rules.'),
    'number_emergency': (['edstays.subject_id', 'edstays.intime', 'edstays.outtime'],
                         'Requires separately accessed MIMIC-IV-ED or equivalent. Verify prior-year coverage.'),
    'number_outpatient': (['outpatient_visits.subject_id', 'outpatient_visits.visit_time'],
                          'Requires an approved external outpatient visit source; this is not a standard MIMIC hospital table.'),
    'time_in_hospital': (['admissions.admittime', 'admissions.dischtime'],
                         'Derive integer stay days; approve rounding and the model range of 1–14 days.'),
    'num_lab_procedures': (['labevents.hadm_id', 'labevents.itemid', 'labevents.charttime'],
                           'Define and review lab procedure counts, including repeated measurements and timing.'),
    'num_medications': (['emar.hadm_id', 'emar.medication', 'emar.event_txt', 'emar.charttime'],
                        'Identify administered medicines and normalize names. eMAR coverage is incomplete; orders alone are insufficient.'),
    'number_diagnoses': (['diagnoses_icd.hadm_id', 'diagnoses_icd.icd_code', 'diagnoses_icd.icd_version'],
                         'Review diagnosis count definition and coding differences between sources.'),
    'A1Cresult': (['labevents.hadm_id', 'labevents.itemid', 'labevents.valuenum', 'labevents.charttime', 'd_labitems.itemid', 'd_labitems.label'],
                  'Identify HbA1c tests, units, timing and category mapping; distinguish no result from missing capture.'),
    'cohort': (['diagnoses_icd.hadm_id', 'diagnoses_icd.icd_code', 'diagnoses_icd.icd_version', 'admissions.discharge_location'],
               'Review disease codes, conflicting types, home discharge and eligibility for the selected model.'),
    'outcome': (['admissions.subject_id', 'admissions.admittime', 'admissions.dischtime'],
                'Verify under-30-day readmission capture and follow-up. An absent local return is not a verified negative.'),
    'patient_group': (['patients.subject_id'],
                      'Verify stable pseudonymous grouping of repeat encounters and independence from development data.'),
}


def headers(root: Path, table: str) -> set[str]:
    for folder in (root, root / 'hosp', root / 'ed'):
        for suffix in ('.csv.gz', '.csv'):
            path = folder / (table + suffix)
            if path.is_file():
                opener = gzip.open if suffix.endswith('.gz') else open
                with opener(path, 'rt', encoding='utf-8-sig', newline='') as stream:
                    return set(next(csv.reader(stream), []))
    return set()


def review_template(model: str, dataset_reference: str):
    return {'modelId': model, 'datasetReference': dataset_reference,
            'checks': {key: {'approved': False, 'reviewer': '', 'reviewedOn': '', 'evidence': ''} for key in MAPPINGS}}


def reviewed(entry, today: date) -> bool:
    if not isinstance(entry, dict) or entry.get('approved') is not True:
        return False
    if not all(isinstance(entry.get(key), str) and entry[key].strip() for key in ('reviewer', 'reviewedOn', 'evidence')):
        return False
    try:
        return date.fromisoformat(entry['reviewedOn']) <= today
    except ValueError:
        return False


def audit(root: Path, model: str, dataset_reference: str, review: dict | None = None) -> dict:
    if model not in SPECS or not root.is_dir() or not dataset_reference.strip():
        raise ValueError('Provide a supported model, dataset reference and an existing table directory.')
    if review is not None:
        if not isinstance(review, dict) or review.get('modelId') != model or review.get('datasetReference') != dataset_reference:
            raise ValueError('Review model and dataset reference must match the audit.')
        review = review.get('checks')
        if not isinstance(review, dict) or set(review) - set(MAPPINGS):
            raise ValueError('Review file contains invalid mapping keys.')
    review = review or {}
    cache = {}
    checks = []
    for field, (requirements, note) in MAPPINGS.items():
        missing = []
        for requirement in requirements:
            table, column = requirement.split('.', 1)
            if table not in cache:
                cache[table] = headers(root, table)
            if column not in cache[table]:
                missing.append(requirement)
        approved = reviewed(review.get(field), date.today())
        status = 'source_unavailable' if missing else 'reviewed' if approved else 'review_required'
        checks.append({'field': field, 'status': status, 'missingColumns': missing, 'mappingNote': note,
                       'review': review.get(field) if approved else None})
    return {'modelId': model, 'datasetReference': dataset_reference, 'createdAt': datetime.now(timezone.utc).isoformat(),
            'reviewComplete': all(c['status'] == 'reviewed' for c in checks), 'checks': checks,
            'limitations': ['Only CSV headers were checked. Values, coverage and clinical equivalence were not verified.',
                            'Review approvals are caller attestations. They do not establish clinical validity.',
                            'No patient rows were exported or scored.']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True, help='Directory containing CSV tables or hosp/ and ed/ subdirectories')
    parser.add_argument('--model', choices=sorted(SPECS), required=True)
    parser.add_argument('--dataset-reference', required=True, help='Non-identifying, versioned cohort reference')
    parser.add_argument('--review', type=Path, help='Optional completed mapping review JSON')
    parser.add_argument('--review-template', type=Path, help='Write a new blank review JSON')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    try:
        review = json.loads(args.review.read_text(encoding='utf-8')) if args.review else None
        result = audit(args.input, args.model, args.dataset_reference, review)
        if args.review_template:
            with args.review_template.open('x', encoding='utf-8') as out:
                json.dump(review_template(args.model, args.dataset_reference), out, indent=2)
                out.write('\n')
        with args.output.open('x', encoding='utf-8') as out:
            json.dump(result, out, indent=2)
            out.write('\n')
    except (OSError, ValueError) as exc:
        parser.exit(1, f'Mapping audit failed: {exc}\n')
    print('Review complete:', result['reviewComplete'])
    for check in result['checks']:
        print(check['field'], check['status'])


if __name__ == '__main__':
    main()
