# Sample Patient data

The official Synthea April 2020 CSV sample is installed in `data/external/Sample Patient data/`. The folder is excluded from Git and Docker builds. All records are synthetic.

| Table | Rows |
| --- | ---: |
| patients.csv | 1,171 |
| encounters.csv | 53,346 |
| conditions.csv | 8,376 |
| observations.csv | 299,697 |
| medications.csv | 42,989 |
| procedures.csv | 34,981 |

An approximate patient-level code and description check found 76 people with type 2 diabetes, 302 with hypertension and 44 with both. No explicitly coded type 1 diabetes patients were found in this sample. These counts reflect conditions recorded at any point in the simulated history, not eligible discharge cohorts.

The files are linked relational tables. They need transformation into the RiskLens encounter schema before uploading. Synthea can support software testing and demonstrations. Its simulated records cannot establish clinical accuracy. Type 1 testing needs an additional clearly labelled synthetic source or custom simulation.

To reproduce the download into a new directory, run `python .\scripts\download_synthea_sample.py --output '.\data\external\Sample Patient data new'` from the project root. The script verifies the pinned archive checksum.

Source: [Official Synthea sample repository](https://github.com/synthetichealth/synthea-sample-data) and [Synthea downloads](https://synthetichealth.github.io/downloads.html). Please cite [Walonoski et al.](https://doi.org/10.1093/jamia/ocx079).

## RiskLens upload fixtures

The only ready-to-upload sample files are in `data/external/Sample Patient data/RiskLens CSV/`. See [the upload guide](../data/UPLOAD_GUIDE.md) for which disease file to select. These canonical files serve both Disease risk analysis and Research worklist. Disease risk analysis removes the synthetic `member_id` in the browser. Do not use the separate identifier-free copies; they have been removed to avoid duplicate choices.

| File | Encounters | Source |
| --- | ---: | --- |
| `type2_diabetes_01.csv` | 191 | Synthea, type 2 |
| `hypertension_01.csv` | 86 | Synthea, hypertension with diabetes |
| `type1_diabetes_01.csv` | 50 | Independently simulated test cases |

These are software-test fixtures. The source tables lack discharge destination, so home discharge is assumed for the simulated scenario. They do not establish clinical eligibility or model accuracy. Field mappings approximate the historical training fields. Some encounters may appear in both disease cohorts. See the generated README and manifest for details.

To regenerate into a new directory from the project root, run

```powershell
python .\scripts\convert_synthea_risklens.py --output '.\data\external\Sample Patient data\RiskLens CSV new'
```

For a synthetic demonstration, sign in as Data Engineer, open **Research worklist**, select the matching disease and upload one CSV. Review the column mappings. The confirmation refers to cohort and home discharge, which are assumptions of these test fixtures. Use verified source records for any real cohort confirmation. A Care Manager in the same organization can then review the saved research estimates.

For **Disease risk analysis → Analyze a CSV**, choose the matching cohort and use the same canonical file in `RiskLens CSV`. The browser discards the synthetic member identifier before submitting scoring features. Results use row numbers and are not saved to the research worklist.
