# Step 5 — model input mapping review

The local `audit_mimic_mapping.py` tool checks whether the source table headers exist and records a reviewer’s mapping decisions for a specific model and dataset version. It reads headers only. It does not extract patient rows, score patients or establish clinical readiness.

## Public demo result

For the downloaded demo tables, age, inpatient history, stay length, diagnosis count, cohort, outcome and patient grouping require review. Emergency visits, outpatient visits, laboratory counts, medication counts and HbA1c lack the required local source tables. Some tables exist in other MIMIC modules or releases. Outpatient history requires an approved source with suitable linkage and coverage.

The available headers cannot establish data completeness or equivalence. In particular, prior-year utilization requires adequate observation, prescriptions differ from administrations, and a missing local readmission does not establish a negative outcome. The MIMIC eMAR system also has incomplete historical coverage.

## Run

From the project root, choose new output filenames. This example uses the public demo.

```powershell
.\ml-service\.venv\Scripts\python.exe .\ml-service\audit_mimic_mapping.py `
  --input .\data\external\mimic-iv-demo-2.2 `
  --model type2_diabetes --dataset-reference mimic-demo-2.2 `
  --review-template .\data\external\mimic-iv-demo-2.2\review-new.json `
  --output .\data\external\mimic-iv-demo-2.2\audit-new.json
```

For an approved dataset, place CSV or gzip-compressed CSV tables in the input directory or its `hosp` and `ed` subdirectories. The optional `outpatient_visits` table is a project-specific, approved external source with `subject_id` and `visit_time`. Linkage and provenance must be verified separately. Use a versioned, non-identifying dataset reference.

Have a qualified reviewer complete each mapping’s approval, reviewer, ISO date and evidence reference after inspecting definitions and coverage. Run again with `--review path-to-reviewed.json` and a new `--output` path. The model and dataset reference must match. Missing source columns remain blocked even when a review is marked approved. `reviewComplete` records schema presence and reviewer attestations only.

After approved mapping, the remaining work is to implement and independently verify the extraction, follow-up and evaluation protocol on authorized data. Keep restricted data in the approved environment and follow the applicable data-use agreement.

Source references: [MIMIC admissions](https://mimic.mit.edu/docs/iv/modules/hosp/admissions), [patients](https://mimic.mit.edu/docs/iv/modules/hosp/patients.html), [lab events](https://mimic.mit.edu/docs/iv/modules/hosp/labevents.html), [eMAR](https://mimic.mit.edu/docs/iv/modules/hosp/emar.html), and [prescriptions](https://mimic.mit.edu/docs/iv/modules/hosp/prescriptions.html).
