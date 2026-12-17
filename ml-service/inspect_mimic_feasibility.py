"""Aggregate feasibility checks for the public MIMIC-IV demo. No patient rows are exported."""
import argparse
import json
import re
from pathlib import Path

import pandas as pd


def inspect(directory: Path) -> dict:
    admissions = pd.read_csv(directory / 'admissions.csv.gz', usecols=[
        'subject_id', 'hadm_id', 'admittime', 'dischtime', 'discharge_location', 'hospital_expire_flag'])
    patients = pd.read_csv(directory / 'patients.csv.gz', usecols=['subject_id'])
    diagnoses = pd.read_csv(directory / 'diagnoses_icd.csv.gz', dtype={'icd_code': str},
                            usecols=['hadm_id', 'icd_code', 'icd_version'])
    admissions['admittime'] = pd.to_datetime(admissions['admittime'], errors='coerce')
    admissions['dischtime'] = pd.to_datetime(admissions['dischtime'], errors='coerce')
    admissions = admissions.sort_values(['subject_id', 'admittime', 'hadm_id']).copy()
    admissions['next_admission'] = admissions.groupby('subject_id')['admittime'].shift(-1)
    gap = admissions['next_admission'] - admissions['dischtime']
    admissions['observed_return'] = (gap >= pd.Timedelta(0)) & (gap < pd.Timedelta(days=30))
    flags = {}
    for hadm, group in diagnoses.groupby('hadm_id'):
        type1 = type2 = diabetes = hypertension = False
        for row in group.itertuples(index=False):
            code = str(row.icd_code).replace('.', '').strip().upper()
            if row.icd_version == 10:
                type1 |= code.startswith('E10')
                type2 |= code.startswith('E11')
                diabetes |= bool(re.match(r'^E(?:08|09|10|11|13)', code))
                hypertension |= bool(re.match(r'^I(?:10|11|12|13|15)', code))
            elif row.icd_version == 9:
                type1 |= bool(re.fullmatch(r'250\d[13]', code))
                type2 |= bool(re.fullmatch(r'250\d[02]', code))
                diabetes |= code.startswith('250')
                hypertension |= bool(re.match(r'^40[1-5]', code))
        flags[hadm] = (type1 and not type2, type2 and not type1, hypertension and diabetes)
    home = admissions['discharge_location'].isin(['HOME', 'HOME HEALTH CARE']) & admissions['hospital_expire_flag'].eq(0)
    valid_dates = admissions['admittime'].notna() & admissions['dischtime'].notna()
    cohorts = {}
    for index, name in enumerate(['type1_diabetes', 'type2_diabetes', 'hypertension_with_diabetes']):
        eligible = admissions[home & valid_dates & admissions['hadm_id'].map(lambda h: flags.get(h, (False, False, False))[index])]
        cohorts[name] = {'candidateEncounters': len(eligible), 'candidatePatients': int(eligible['subject_id'].nunique()),
                         'observedSameSourceReturnsUnder30Days': int(eligible['observed_return'].sum())}
    return {'source': 'MIMIC-IV Clinical Database Demo 2.2', 'patients': int(patients['subject_id'].nunique()),
            'admissions': len(admissions), 'candidateCohorts': cohorts,
            'limitations': ['Approximate ICD-based candidates with home discharge; eligibility needs clinical review.',
                            'Returns are observed in the source hospital only. Absence of a return is not a verified negative.',
                            'Prior-year outpatient and emergency use and other feature definitions are not established as comparable.',
                            'This demo is insufficient for independent clinical validation. No model scores were calculated.']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    report = inspect(args.input)
    with args.output.open('x', encoding='utf-8') as output:
        json.dump(report, output, indent=2)
        output.write('\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
