# Step 2 — shared disease research workflow

The **Research worklist** connects the Data Engineer and Care Manager views. It is separate from the older synthetic 365-day demonstration worklist.

## Use it

1. Start the ML service, backend and frontend using the commands in the README. The backend applies migration V5 on startup. Review and back up any production database before starting against it.
2. Sign in as a Data Engineer and open **Research worklist**. Download the CSV template and select the disease cohort.
3. Prepare 1–250 eligible hospital encounters, one unique pseudonymous ID per row. Each file must have exactly ten columns and be at most 1 MB. Confirm the cohort and home-discharge criteria before scoring.
4. Choose the CSV, review each mapping, and select **Approve mapping and score**. The backend validates the rows and sends clinical fields without IDs to the scoring service. A successful run saves the model version, estimates and contributing factors to the organization’s database.
5. Sign in as a Care Manager in the same organization. Open **Research worklist**, select a run, and review the estimates in descending order. Mark an estimate reviewed when appropriate. This records a review and does not schedule outreach.

Care Managers may also use **Mark all reviewed** on a selected run to record review for every pending estimate in that run. This action is organization-scoped and writes one audit entry with the number of estimates updated.

Example synthetic CSV for testing only

```csv
member_id,age,number_inpatient,number_emergency,number_outpatient,time_in_hospital,num_lab_procedures,num_medications,number_diagnoses,A1Cresult
DEMO-001,[60-70),1,0,2,4,30,12,7,not_recorded
DEMO-002,[50-60),0,1,1,3,18,8,5,Norm
```

Use age bands from `[0-10)` through `[90-100)` in ten-year increments. HbA1c categories are `not_recorded`, `Norm`, `>7` and `>8`. Visit counts refer to the prior year, and stay length, procedures and medications refer to the current admission. Use only pseudonymous IDs and never include names or other direct identifiers.

## What the scores mean

The models estimate recorded readmission in under 30 days after discharge. They cover type 1 diabetes, type 2 or unspecified diabetes, and hypertension **with diabetes**. They do not predict disease onset. Cohort eligibility is confirmed by the engineer and is not inferred from the CSV. The models use historical data with limited discrimination and have not been independently validated for clinical use. Scores and model contributions are for research only and do not establish causation or direct care.

The backend retains pseudonymous IDs, scores, factors and review metadata. It does not save the uploaded clinical rows in this workflow. Access is restricted by role and organization. Treat all research data as sensitive. The older upload and mapping pages still belong to the separate synthetic demonstration pipeline.

## Verification

Build the backend with `.\mvnw.cmd package` from the backend directory and the frontend with `npm run build` from the frontend directory. The `scripts/audit_isolated.py` script runs browser and API checks against a disposable local PostgreSQL instance, including cross-organization access checks. It requires PostgreSQL binaries, Chrome, Playwright and httpx in the Python environment.
