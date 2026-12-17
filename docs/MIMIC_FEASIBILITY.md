# Step 4 — independent source feasibility

The public [MIMIC-IV Clinical Database Demo 2.2](https://physionet.org/content/mimic-iv-demo/2.2/) provides de-identified records for 100 patients under the Open Data Commons Open Database License. Cite Johnson et al., [MIMIC-IV Clinical Database Demo](https://doi.org/10.13026/dp1f-ex47). Follow the linked license when using or redistributing the data.

The downloaded admissions, patients and diagnoses tables are in `data/external/mimic-iv-demo-2.2/`. This directory is ignored by Git and Docker. The downloader checks the files against the published SHA-256 values. The local `feasibility.json` contains aggregate counts only.

## Findings

The demo contains 275 admissions across 100 patients. A preliminary code-based screen of home discharges found the following candidates. These are overlapping, approximate groups and need clinical review.

| Candidate cohort | Encounters | Patients | Observed same-source returns under 30 days |
| --- | ---: | ---: | ---: |
| Type 1 diabetes | 1 | 1 | 1 |
| Type 2 diabetes | 58 | 24 | 12 |
| Hypertension with diabetes | 52 | 21 | 11 |

The screen does not establish complete follow-up, equivalent predictor definitions, or exact training eligibility. A missing return in these tables cannot be treated as a confirmed negative. The demo does not establish the prior-year outpatient and emergency counts used by the models. No risk scores or performance metrics were calculated from it. The number of patients is also too small for a dependable validation study.

## Reproduce

From the project root in PowerShell, download into a new directory if the files are not already present. `curl` and the ML Python environment are required.

```powershell
python .\scripts\download_mimic_demo.py --output .\data\external\mimic-demo-new
.\ml-service\.venv\Scripts\python.exe .\ml-service\inspect_mimic_feasibility.py `
  --input .\data\external\mimic-demo-new `
  --output .\data\external\mimic-demo-new\feasibility.json
```

## Next requirements

The [full MIMIC-IV dataset](https://physionet.org/content/mimiciv/) requires credentialing and a signed data-use agreement. See the [MIT access guide](https://mimic.mit.edu/docs/faq/how-to-get-access.html). Obtain access through the official process if appropriate for the project. Review the agreement before using any cloud or external service.

Even with access, a clinical and statistical reviewer must approve cohort definitions, feature harmonisation, outcome capture and sample size. The source may not capture care outside the hospital. If comparable inputs or follow-up cannot be established, obtain a different approved cohort. The existing models remain research-only.
