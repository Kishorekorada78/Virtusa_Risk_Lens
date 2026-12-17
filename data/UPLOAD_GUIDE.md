# Which CSV should I upload?

For the disease scoring screen, use only the three files in:

`data/external/Sample Patient data/RiskLens CSV/`

| Choose disease | Upload this file | Rows |
|---|---|---:|
| Type 1 diabetes | `type1_diabetes_01.csv` | 50 |
| Type 2 diabetes | `type2_diabetes_01.csv` | 191 |
| Hypertension with diabetes | `hypertension_01.csv` | 86 |

Select the matching disease cohort in RiskLens, then upload its one CSV. The scoring page removes the synthetic `member_id` in the browser before submitting features. These are synthetic examples for demonstrating the software, not real patient data and not evidence of clinical performance.

Do not upload CSVs from `data/demo/`, `data/synthetic/`, `data/external/uci-diabetes/`, or the linked Synthea source tables under `data/external/Sample Patient data/`. Those folders contain app fixtures, model source/training data, validation examples, or relational source records—not the three ready-to-upload samples.
