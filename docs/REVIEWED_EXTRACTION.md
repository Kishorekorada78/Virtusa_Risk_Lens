# Step 6 — reviewed cohort extraction

The local pipeline stages selected MIMIC tables in SQLite and exports a model-ready CSV only after a matching mapping audit and extraction protocol have been approved. It does not supply a clinically approved MIMIC query or assert that the public demo is suitable for evaluation.

## Prepare in an approved environment

Keep all source tables, SQLite files, queries and outputs in an access-controlled directory excluded from Git and Docker. SQLite staging contains source identifiers. Full MIMIC access and storage must comply with the signed data-use agreement. Large tables can require substantial disk space and staging time.

From the repository root, a local staging example for the public demo is

```powershell
.\ml-service\.venv\Scripts\python.exe .\ml-service\stage_mimic_sqlite.py `
  --input .\data\external\mimic-iv-demo-2.2 `
  --tables admissions patients diagnoses_icd `
  --output .\data\external\mimic-iv-demo-2.2\stage-new.sqlite
```

Select only authorized, needed tables. Staged columns are text, and empty CSV cells remain empty strings. Reviewed SQL must explicitly handle types and missing values. The public demo lacks the required sources and approvals for export.

## Review and export

1. Follow [Step 5](MIMIC_MAPPING_REVIEW.md) to audit the authorized source and record clinical reviews for the specific model and dataset reference.
2. Write a single read-only SQL query against the staged database using the approved definitions. `reviewed_cohort.sql.example` shows the required output columns. Its `reviewed_encounters` table is a contract placeholder, and does not exist in standard MIMIC. Return exactly the clinical fields, a stable `patient_group`, and binary `outcome`. Never substitute missing utilization with zero or treat an unobserved return as a confirmed negative.
3. Create a draft protocol using the actual reviewed query, database snapshot and completed audit. Choose new file paths. The draft contains hashes of all three inputs.

```powershell
.\ml-service\.venv\Scripts\python.exe .\ml-service\prepare_reviewed_cohort.py init `
  --database 'C:\secure\cohort.sqlite' --query 'C:\secure\approved-query.sql' `
  --audit 'C:\secure\completed-audit.json' --output 'C:\secure\protocol-draft.json'
```

4. Have the qualified reviewer verify that the mapping audit covers the exact staged source, then verify the query, cohort, independent source and outcome follow-up. Record approval, reviewer, date and evidence in the protocol. Set `independenceConfirmed` and `followupConfirmed` only after verification. A reviewer may optionally name a non-identifying subgroup column returned by the query.
5. Set `RISKLENS_PSEUDONYM_KEY` to a securely generated secret of at least 32 bytes in the local environment. The exporter HMAC-pseudonymises patient groups. Keep the key private and stable for the dataset. Run the export with new paths.

```powershell
.\ml-service\.venv\Scripts\python.exe .\ml-service\prepare_reviewed_cohort.py extract `
  --database 'C:\secure\cohort.sqlite' --query 'C:\secure\approved-query.sql' `
  --audit 'C:\secure\completed-audit.json' --protocol 'C:\secure\protocol-approved.json' `
  --output 'C:\secure\evaluation-cohort.csv' --receipt 'C:\secure\export-receipt.json'
```

The exporter checks the approval records and hashes, executes one read-only query, validates the canonical fields and writes an aggregate receipt. It refuses existing output paths and limits exports to 500,000 rows. Use the resulting CSV with the [Step 3 evaluation tool](EXTERNAL_VALIDATION.md) only after the study protocol is approved.

These checks record attestations. They cannot verify reviewer identity, clinical equivalence, completeness or independence. The query and source data still require independent review. The exported CSV remains sensitive research data.
