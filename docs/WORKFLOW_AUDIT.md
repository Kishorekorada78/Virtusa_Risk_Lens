# RiskLens workflow audit

## Scope

The audit ran the frontend in Chrome against the Spring backend, FastAPI model service and a disposable PostgreSQL instance. All 75 workflow checks passed. Test accounts and synthetic uploads were created only in that instance. No production Neon records were changed. This is a local integration test, not a production load test or clinical validation.

## Results

| Area | Verified behaviour |
| --- | --- |
| Registration and sign-in | A role-bound invitation creates an account, displays a success screen and requires sign-in. The engineer lands on Upload and the care manager on Home. |
| Access control | The engineer was denied the care Home API. The care manager was denied the upload API and redirected away from Upload. A second organization could not retrieve the first organization's member. |
| Upload and mapping | An incomplete lookup CSV was flagged by validation. A synthetic member CSV was uploaded, required fields approved in the UI and the mapping submitted for scoring. |
| Care workspace | Home, Worklist, Member reasons, member details, Follow-up planner, Evidence report, Audit log, Profile and Settings rendered. The API returned scored members and accepted review, notes, outreach and capacity updates. Follow-up completion and alert read status persisted. |
| Engineer workspace | Upload, Mapping approval, Workspace monitoring, Disease risk analysis, Evidence report, Audit log, Profile and Settings rendered. Monitoring returned data. |
| Shared controls | The account menu opened Profile, the theme switch worked, the notification panel opened, command search found Worklist, and a selected surface style persisted after reload. |
| Disease analysis | A single estimate rendered in the UI, a two-row CSV was scored and downloaded, and all three model endpoints returned scores. |

The browser exposed a registration transition that could remain on “Working…” after a successful HTTP 201. The transition was changed to render the success state directly and the flow passed on retest. Disease input controls now have explicit accessible names.

## Model evidence

The service loads trained scikit-learn logistic regression artifacts. The three disease models use historical, de-identified UCI hospital encounters and predict recorded readmission in under 30 days after discharge. They do not predict disease onset. Cohort confirmation is supplied by the user. Hypertension is limited to encounters with diabetes, and the type 2 cohort includes unspecified diabetes.

| Research model | Held-out ROC AUC | Test encounters |
| --- | ---: | ---: |
| Type 1 diabetes | 0.6620 | 972 |
| Type 2 or unspecified diabetes | 0.6308 | 1,042 |
| Hypertension with diabetes | 0.6274 | 3,021 |

These values come from the included model reports. The models have limited discrimination and lack independent clinical validation. The disease estimate is returned for the session and does not populate the worklist.

The upload → mapping → worklist workflow uses a separate 365-day model trained on synthetic data. Its report identifies `risklens-logreg-v1.0-synthetic` and a held-out ROC AUC of 0.7438. A successful scoring run does not establish clinical accuracy.

## Checks and limits

- Spring tests passed, 25 tests. FastAPI tests passed, 10 tests. The TypeScript/Vite production build passed.
- The frontend has no `lint` script. Vite warned that the main JavaScript chunk exceeds 500 kB.
- The language setting saves a local preference and updates the document language. The interface text is not translated by that setting.
- Profile is read-only. Password reset was previously deferred and is not an email-based recovery flow.
- The audit checked page rendering and selected controls. It did not exhaustively test every visual state, load level, browser, accessibility requirement or production deployment setting.
- No live patient data was uploaded and no production Neon write or end-to-end production connection was tested in this audit.

## Next priorities

1. Keep disease research clearly separated from the synthetic worklist. Integrate a validated disease-specific workflow only after defining the intended outcome and clinical review process.
2. Obtain current, appropriately licensed representative data and independent validation. Assess calibration, subgroup performance, missingness, baseline comparison and clinical utility before clinical use.
3. Add real translations for the selected language and a secure account recovery process. Add automated accessibility and end-to-end tests for remaining controls.
4. Measure upload and scoring latency against realistic sizes and Neon network conditions. Consider asynchronous jobs for long runs and code splitting for the large frontend bundle.
5. Verify production migrations, backups, secrets, TLS, rate limits and organization isolation before deployment.

## Reproduce locally

Build the backend JAR and install frontend dependencies. Install `httpx` and `playwright` in the ML virtual environment and provide a Chrome executable and PostgreSQL binaries. From the repository root, run the following with paths adjusted for your machine.

```powershell
Set-Location .\backend
.\mvnw.cmd -q -DskipTests package
Set-Location ..\frontend
npm install
Set-Location ..
.\ml-service\.venv\Scripts\python.exe -m pip install httpx playwright
.\ml-service\.venv\Scripts\python.exe .\scripts\audit_isolated.py --postgres-bin 'C:\Program Files\PostgreSQL\18\bin' --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

The script starts its own loopback services and temporary database, stops them on completion and retains diagnostic files in the system temporary directory. It uses the synthetic `data/demo/customer_a.csv` fixture.
