# Disease risk research workflow

## Scope and data

RiskLens includes three research models for recorded readmission **under 30 days after discharge**. The scores do not predict the onset of diabetes or hypertension. They are not validated for clinical decisions.

The source is Clore, Cios, DeShazo and Strack, [Diabetes 130-US Hospitals for Years 1999–2008](https://doi.org/10.24432/C5230J), UCI Machine Learning Repository, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It contains 101,766 historical, de-identified hospital encounters. The downloaded archive and extracted files are in `data/external/uci-diabetes/` and are excluded from Git and Docker builds. Handle the records as sensitive research data.

The training code restricts encounters to home discharge dispositions 1, 6 and 8. Type 1 uses ICD-9 250 codes ending in 1 or 3. Type 2 uses codes ending in 0 or 2, which include unspecified diabetes. Encounters with conflicting diabetes codes are excluded from those two cohorts. Hypertension uses ICD-9 401–405 and is limited to the diabetes population in this dataset. It can overlap either diabetes cohort. These are coded encounter definitions, and clinical confirmation is required.

## Evaluation

Patients are grouped before the 60/20/20 training, validation and test split. Preprocessing and logistic regression are fitted on training data only. The held-out test results are shown below.

| Cohort | Test encounters | Events | ROC AUC | Average precision | Brier |
| --- | ---: | ---: | ---: | ---: | ---: |
| Type 1 diabetes | 972 | 113 | 0.6620 | 0.2220 | 0.0986 |
| Type 2 or unspecified diabetes | 1,042 | 110 | 0.6308 | 0.1859 | 0.0922 |
| Hypertension with diabetes | 3,021 | 271 | 0.6274 | 0.1773 | 0.0791 |

These internal results show limited discrimination. The data are old, readmissions may be incompletely captured, and the models have no independent validation. Before any clinical deployment, obtain current representative data, validate calibration and subgroup performance, assess clinical utility against a baseline, and obtain clinical and privacy review. Model contributions describe associations in the fitted model and do not establish causation.

## Run and use

Run PostgreSQL, the Spring backend, FastAPI and the frontend. After signing in, open **Disease risk analysis** in either role. Choose a cohort, enter the discharge-time fields, confirm eligibility and calculate. The CSV panel downloads the exact headers, accepts 1–250 rows and exports estimates by row number. Use only the specified fields and omit names and identifiers. Estimates are returned for the current session and are not saved to the legacy worklist. The audit log records the model and encounter count for successful requests without clinical fields.

The existing upload, mapping, worklist and evidence flow uses the separate **synthetic-trained 365-day model**. It remains a demonstration. Its outputs have not been clinically validated and do not use the three readmission models.

## Reproduce training

From the repository root in PowerShell, with the ML virtual environment installed

```powershell
python .\scripts\download_uci_diabetes.py
Set-Location .\ml-service
.\.venv\Scripts\python.exe .\train_disease_models.py --input ..\data\external\uci-diabetes\diabetic_data.csv
```

The download command refuses to overwrite existing files unless `--replace` is supplied. Training writes trusted `.joblib` artifacts and JSON reports into `ml-service/artifacts/disease`. Restart the ML service after retraining. Do not load untrusted joblib files.

To generate small identifier-free CSV examples from the downloaded records, run from `ml-service`

```powershell
.\.venv\Scripts\python.exe .\export_disease_examples.py --input ..\data\external\uci-diabetes\diabetic_data.csv --output ..\data\external\uci-diabetes\analysis-inputs
```

These examples are for interface testing and are not an independent validation set.

## Ready-to-use historical encounter samples

`data/external/uci-diabetes/heldout-examples/` contains 25 identifier-free input rows and a matching results file for each of the three cohorts. Choose the corresponding `*-inputs.csv` in **Disease risk analysis → Analyze a CSV**. Results files include the model estimate and the recorded outcome, aligned by `row_number`. Never upload the results file as input. These are historical research encounters, and hypertension rows also have diabetes. The same encounter can appear in more than one cohort.

The sample uses the same patient-group test split as the training script. This is held out from training when the included models were produced by that script from the same source data. It does not provide independent clinical validation. To reproduce in a new directory, run from `ml-service`.

```powershell
.\.venv\Scripts\python.exe .\export_heldout_examples.py --input ..\data\external\uci-diabetes\diabetic_data.csv --output ..\data\external\uci-diabetes\heldout-examples-new
```

For hypertension without diabetes, obtain an appropriately licensed longitudinal cohort with discharge dates, follow-up and outcome labels. The [MIMIC-IV demo](https://physionet.org/content/mimic-iv-demo/1.0/) contains only 100 patients and is suitable for prototyping data preparation. Full [MIMIC-IV](https://mimic.mit.edu/docs/iv/) access requires credentialing and applicable data-use terms. Neither is included in this project.

## Registration invitations

New registrations require an invitation bound to the email, organization and role. A database administrator can create a one-use invitation after the backend has applied its migrations. The SQL file contains a token hash, and the console displays the secret code once. Verify the recipient and role before sharing the code securely.

```powershell
python .\scripts\create_registration_invite.py --organization "Example Health" --slug example-health --email user@example.org --role care_manager --create-organization --output .\user.invite.sql
psql -h localhost -U risklens -d risklens -v ON_ERROR_STOP=1 -f .\user.invite.sql
```

Omit `--create-organization` when the organization already exists. Use your actual database connection and restrict access to the generated file. Invitations expire after 24 hours. Users must sign in after registration. Existing accounts remain unchanged.

## Deployment notes

Set a strong `ML_SERVICE_TOKEN` for both backend and ML service and keep the ML endpoint on a private network. Disable `RISKLENS_DEMO_SEED` outside local demonstrations. Existing seeded accounts require separate review and removal or disabling. Production requires TLS, managed secrets, rate limiting, access review, monitoring, backups and a clinical validation process.

Workspace appearance choices are available in Settings for both roles and are saved on the current device. Colour palettes and surface styles can be selected independently. Gateway and authentication backgrounds remain unchanged.
