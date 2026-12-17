"""Build synthetic-only RiskLens upload fixtures from the pinned Synthea sample."""
import argparse
from collections import Counter, defaultdict
import csv
from datetime import datetime, timedelta, timezone
import hashlib
import json
import math
from pathlib import Path
import random
import re
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/external/Sample Patient data'
FIELDS = ('member_id', 'age', 'number_inpatient', 'number_emergency', 'number_outpatient',
          'time_in_hospital', 'num_lab_procedures', 'num_medications', 'number_diagnoses', 'A1Cresult')
LAB_CODES = {'4548-4', '17856-6', '59261-8', '2345-7', '2339-0', '2160-0', '33914-3',
             '3094-0', '2093-3', '2085-9', '13457-7', '2571-8', '14959-1', '1751-7'}
LIMITS = {'number_inpatient': 100, 'number_emergency': 100, 'number_outpatient': 200,
          'num_lab_procedures': 200, 'num_medications': 100, 'number_diagnoses': 30}


def rows(directory, table):
    with (directory / f'{table}.csv').open(encoding='utf-8-sig', newline='') as stream:
        yield from csv.DictReader(stream)


def timestamp(value):
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    return parsed.astimezone(timezone.utc).replace(tzinfo=None) if parsed.tzinfo else parsed


def disease_tags(code, description):
    text = description.lower()
    tags = set()
    if code == '46635009' or re.search(r'\btype (?:1|i) diabetes\b', text):
        tags.add('type1')
    if code == '44054006' or re.search(r'\btype (?:2|ii) diabetes\b', text):
        tags.add('type2')
    if code == '59621000' or text in {'hypertension', 'essential hypertension'}:
        tags.add('hypertension')
    return tags


def age_band(birth, at):
    years = at.year - birth.year - ((at.month, at.day) < (birth.month, birth.day))
    if not 0 <= years < 100:
        return None
    lower = years // 10 * 10
    return f'[{lower}-{lower + 10})'


def a1c_category(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(number) or not 0 < number <= 30:
        return None
    return '>8' if number > 8 else '>7' if number > 7 else 'Norm'


def history_counts(encounters, start):
    counts = Counter()
    for encounter in encounters:
        if start - timedelta(days=365) <= encounter['start'] < start:
            kind = encounter['kind']
            if kind in {'inpatient', 'emergency'}:
                counts[kind] += 1
            elif kind in {'outpatient', 'ambulatory', 'wellness'}:
                counts['outpatient'] += 1
    return counts


def build(directory):
    births = {r['Id']: datetime.fromisoformat(r['BIRTHDATE']).date()
              for r in rows(directory, 'patients') if r['BIRTHDATE']}
    encounters = defaultdict(list)
    for r in rows(directory, 'encounters'):
        start, stop = timestamp(r['START']), timestamp(r['STOP'])
        if start and stop and stop >= start:
            encounters[r['PATIENT']].append({'id': r['Id'], 'start': start, 'stop': stop,
                                             'kind': r['ENCOUNTERCLASS'].lower()})
    conditions, diagnoses = defaultdict(list), defaultdict(list)
    for r in rows(directory, 'conditions'):
        tags = disease_tags(r['CODE'], r['DESCRIPTION'])
        if tags and r['START']:
            conditions[r['PATIENT']].append((timestamp(r['START']), timestamp(r['STOP']), tags))
        if r['ENCOUNTER'] and r['CODE'] and r['START']:
            diagnoses[r['ENCOUNTER']].append((timestamp(r['START']), r['CODE']))
    medications = defaultdict(list)
    for r in rows(directory, 'medications'):
        if r['ENCOUNTER'] and r['CODE'] and r['START']:
            medications[r['ENCOUNTER']].append((timestamp(r['START']), r['CODE']))
    labs, a1c = defaultdict(list), defaultdict(list)
    for r in rows(directory, 'observations'):
        encounter = r['ENCOUNTER']
        if not encounter or r['CODE'] not in LAB_CODES or not r['DATE']:
            continue
        when = timestamp(r['DATE'])
        labs[encounter].append(when)
        if r['CODE'] in {'4548-4', '17856-6', '59261-8'} and r['UNITS'] == '%':
            category = a1c_category(r['VALUE'])
            if category:
                a1c[encounter].append((when, category))
    result = {'type2_diabetes': [], 'hypertension': [], 'type1_diabetes': []}
    skipped = Counter()
    for patient, visits in encounters.items():
        for visit in visits:
            if visit['kind'] != 'inpatient':
                continue
            start, stop, eid = visit['start'], visit['stop'], visit['id']
            if patient not in births or not (band := age_band(births[patient], start.date())):
                skipped['age'] += 1
                continue
            days = max(1, math.ceil((stop - start).total_seconds() / 86400))
            if days > 14:
                skipped['stay_over_14_days'] += 1
                continue
            # Only use conditions known by discharge and active during the stay.
            tags = set().union(*(t for began, ended, t in conditions[patient]
                                 if began <= stop and (ended is None or ended >= start)))
            cohorts = []
            if 'type2' in tags and 'type1' not in tags:
                cohorts.append('type2_diabetes')
            if 'hypertension' in tags and tags.intersection({'type1', 'type2'}):
                cohorts.append('hypertension')
            if not cohorts:
                continue
            counts = history_counts(visits, start)
            measurements = [(when, category) for when, category in a1c[eid] if start <= when <= stop]
            category = max(measurements, default=(None, 'not_recorded'))[1]
            base = {'age': band, 'number_inpatient': counts['inpatient'], 'number_emergency': counts['emergency'],
                    'number_outpatient': counts['outpatient'], 'time_in_hospital': days,
                    'num_lab_procedures': sum(start <= when <= stop for when in labs[eid]),
                    'num_medications': len({code for when, code in medications[eid] if start <= when <= stop}),
                    'number_diagnoses': len({code for when, code in diagnoses[eid] if when <= stop}),
                    'A1Cresult': category}
            if any(base[k] > limit for k, limit in LIMITS.items()):
                skipped['feature_out_of_range'] += 1
                continue
            for cohort in cohorts:
                token = hashlib.sha256(f'{cohort}\0{patient}\0{eid}'.encode()).hexdigest()[:24]
                result[cohort].append({'member_id': f'SYN-{token}', **base})
    # No Type 1 cases were found in the pinned sample. These are independently simulated UI fixtures.
    rng = random.Random(9217)
    for index in range(50):
        result['type1_diabetes'].append({
            'member_id': f'SYN-T1-{index + 1:04d}', 'age': rng.choice(['[10-20)', '[20-30)', '[30-40)', '[40-50)']),
            'number_inpatient': rng.randrange(0, 4), 'number_emergency': rng.randrange(0, 5),
            'number_outpatient': rng.randrange(1, 12), 'time_in_hospital': rng.randrange(1, 9),
            'num_lab_procedures': rng.randrange(5, 60), 'num_medications': rng.randrange(1, 16),
            'number_diagnoses': rng.randrange(1, 12), 'A1Cresult': rng.choice(['not_recorded', 'Norm', '>7', '>8'])})
    return result, skipped


def export(directory, output):
    if output.exists():
        raise ValueError('Output already exists. Choose a new directory with --output.')
    cohorts, skipped = build(directory)
    output.parent.mkdir(parents=True, exist_ok=True)
    manifest = {'notice': 'Synthetic software-test fixtures only. Discharge destination is unavailable and home discharge is assumed for demonstration. No outcome labels or clinical validation.',
                'source': 'Synthea April 2020 official sample; Type 1 is separately simulated',
                'rows': {key: len(value) for key, value in cohorts.items()}, 'skipped': dict(skipped), 'files': {}}
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp) / 'export'
        stage.mkdir()
        for cohort, records in cohorts.items():
            for offset in range(0, len(records), 250):
                name = f'{cohort}_{offset // 250 + 1:02d}.csv'
                with (stage / name).open('x', newline='', encoding='utf-8') as stream:
                    writer = csv.DictWriter(stream, fieldnames=FIELDS)
                    writer.writeheader()
                    writer.writerows(records[offset:offset + 250])
                manifest['files'][name] = min(250, len(records) - offset)
        (stage / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
        (stage / 'README.md').write_text(
            '# RiskLens synthetic upload fixtures\n\n'
            'Software testing only. See manifest.json for file counts. Type 2 and hypertension files are derived '
            'from Synthea. Hypertension includes only encounters with both hypertension and diabetes. '
            'Type 1 is independently simulated and is not derived from Type 2.\n\n'
            'Synthea does not provide discharge destination in these tables. Home discharge is an explicit '
            'simulation assumption, so these files cannot verify clinical cohort eligibility. Do not use them '
            'for clinical decisions, model training or external validation.\n\n'
            'Mapping uses prior 365-day encounter counts (outpatient includes ambulatory and wellness), '
            'elapsed stay rounded up to days, distinct encounter-linked medication and condition codes, and '
            'counts of selected LOINC lab observations. These are approximations to the training fields. '
            'HbA1c uses the latest linked percent result in the stay, grouped at 7 and 8; Norm is a '
            'model category, not a clinical normal-range assertion. Missing history is counted as zero. '
            'Conditions must be active during the stay and known by discharge. Patients can appear in multiple '
            'encounters or cohorts. IDs identify synthetic encounters, not real patients.\n\n'
            'Upload each CSV separately on Research worklist, selecting the matching cohort. '
            'The confirmation applies only to the documented synthetic scenario. Do not attest to real '
            'discharge eligibility using these files.\n', encoding='utf-8')
        stage.rename(output)
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=SOURCE)
    parser.add_argument('--output', type=Path, default=SOURCE / 'RiskLens CSV')
    args = parser.parse_args()
    try:
        print(json.dumps(export(args.input, args.output), indent=2))
    except (OSError, ValueError, KeyError) as exc:
        parser.exit(1, f'Conversion failed: {exc}\n')
