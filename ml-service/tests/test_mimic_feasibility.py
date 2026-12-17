import pandas as pd

from inspect_mimic_feasibility import inspect


def test_aggregate_screen_distinguishes_observed_returns(tmp_path):
    pd.DataFrame([
        [1, 11, '2020-01-01', '2020-01-04', 'HOME', 0],
        [1, 12, '2020-01-12', '2020-01-15', 'HOME', 0],
        [2, 21, '2020-01-01', '2020-01-04', 'DIED', 1],
    ], columns=['subject_id', 'hadm_id', 'admittime', 'dischtime', 'discharge_location',
                'hospital_expire_flag']).to_csv(tmp_path / 'admissions.csv.gz', index=False)
    pd.DataFrame({'subject_id': [1, 2]}).to_csv(tmp_path / 'patients.csv.gz', index=False)
    pd.DataFrame([[11, 'E119', 10], [11, 'I10', 10], [12, 'E109', 10], [21, 'E119', 10]],
                 columns=['hadm_id', 'icd_code', 'icd_version']).to_csv(tmp_path / 'diagnoses_icd.csv.gz', index=False)
    report = inspect(tmp_path)
    assert report['patients'] == 2 and report['admissions'] == 3
    assert report['candidateCohorts']['type2_diabetes']['observedSameSourceReturnsUnder30Days'] == 1
    assert report['candidateCohorts']['hypertension_with_diabetes']['candidateEncounters'] == 1
    assert report['candidateCohorts']['type1_diabetes']['observedSameSourceReturnsUnder30Days'] == 0
