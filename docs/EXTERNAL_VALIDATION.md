# Step 3 — independent model evaluation

The local evaluation tool scores a frozen disease model on a separately sourced, labelled cohort. It writes an aggregate JSON report and never retrains or changes the model. No independent cohort is included or evaluated by this step.

## Prepare the cohort

Obtain permission to use a separate, representative dataset. Check that patients did not appear in model development, the chosen disease and home-discharge criteria match the model, predictors were available at discharge, and the outcome has complete follow-up. For this model, `outcome=1` means recorded readmission in under 30 days after discharge. Use `0` only when follow-up establishes no such readmission. Exclude encounters with unknown follow-up. Type 2 includes unspecified diabetes, and the hypertension model applies to patients with diabetes.

Prepare a CSV with exactly these columns, plus an optional non-identifying subgroup column such as `region`.

```csv
age,number_inpatient,number_emergency,number_outpatient,time_in_hospital,num_lab_procedures,num_medications,number_diagnoses,A1Cresult,patient_group,outcome
```

Use the same pseudonymous `patient_group` for repeat encounters from one person. Age uses bands such as `[60-70)`. HbA1c categories are `not_recorded`, `Norm`, `>7` and `>8`. Numeric fields must be whole numbers within the model's accepted ranges. The tool rejects missing and invalid fields. Keep the CSV and reports in an approved secure location and omit direct identifiers.

## Run

From `ml-service` in PowerShell, after checking the cohort and replacing the example paths and source description, run

```powershell
.\.venv\Scripts\python.exe .\validate_disease_models.py `
  --input 'C:\secure\external-cohort.csv' `
  --model type2_diabetes `
  --source 'Independent hospital cohort, study period 2025' `
  --confirm-independent-cohort `
  --subgroup region `
  --output 'C:\secure\evaluation-type2.json'
```

Omit `--subgroup region` if the file has no subgroup column. Other model names are `type1_diabetes` and `hypertension`. The default is 200 patient-group bootstrap repetitions. Use `--bootstrap` to change the count. The output path must be new.

## Read the report

The report includes the artifact hash, encounter and patient-group counts, event count, ROC AUC, average precision, Brier score, mean predicted and observed rates, calibration bins and patient-group bootstrap intervals. Subgroup summaries omit groups with fewer than 20 patient groups or fewer than 5 events or non-events. These suppression rules do not guarantee anonymity. Review reports before sharing.

The confirmation flag records the caller's attestation. The software cannot establish independence or clinical suitability. Small samples, incomplete readmission capture, selection bias and subgroup differences can undermine interpretation. Have a clinical and statistical reviewer assess the results, including clinical utility and a relevant comparator, before considering deployment. The existing models remain research-only.

Method reference: [BMJ external validation guidance](https://www.bmj.com/content/384/bmj-2023-074820). For interpretation of scoring rules see [scikit-learn probability calibration](https://scikit-learn.org/stable/modules/calibration.html).
