# RiskLens REST API Contract

## Overview

RiskLens exposes a cookie-session authenticated REST API from the Spring Boot backend (`http://localhost:8080/api`, proxied by Vite at `/api` in development) and an internal Python FastAPI ML microservice (`http://localhost:8000`).

- **Session Cookie**: `RISKLENS_SESSION` (`HttpOnly`, `SameSite=Lax`)
- **CSRF Protection**: `XSRF-TOKEN` cookie + `X-XSRF-TOKEN` header on mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`), excluding `/api/auth/login` and `/api/auth/register`.
- **Error Envelope (`ApiErrorDto`)**:
  ```json
  {
    "message": "Human-readable error description",
    "code": "VALIDATION_ERROR",
    "status": 400,
    "fieldErrors": { "email": "Enter a valid email address" },
    "details": null
  }
  ```

---

## 1. Authentication & Health (`/api/auth`, `/api/health`)

| Method | Path | Auth / Role | Request Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | — | `{ "status": "ok", "service": "risklens-backend" }` |
| `GET` | `/api/auth/csrf` | Public | — | `{ "token": "...", "headerName": "X-XSRF-TOKEN" }` |
| `GET` | `/api/auth/me` | Authenticated | — | `AuthUserDto` (`name`, `email`, `role`, `org`) |
| `POST` | `/api/auth/login` | Public | `{ "email", "password" }` | `AuthUserDto` + `RISKLENS_SESSION` cookie |
| `POST` | `/api/auth/register` | Public | `{ "fullName", "email", "organisation", "password", "role" }` | Data Engineer creates the organization’s first engineer (`201`); Care Manager creates a pending request (`202`) |
| `GET` | `/api/access-requests` | `DATA_ENGINEER` | — | Pending Care Manager requests in the caller’s organization |
| `POST` | `/api/access-requests/{id}/approve` or `/reject` | `DATA_ENGINEER` | — | Approve or reject a request scoped to the caller’s organization |
| `POST` | `/api/auth/logout` | Authenticated / Public | — | `204 No Content` (invalidates session) |

Local development seed users (when `RISKLENS_DEMO_SEED=true`, default password `RiskLensDemo!2026`):
- `engineer@risklens.local` (`data_engineer`)
- `care@risklens.local` (`care_manager`)
- `care.alex@risklens.local` (`care_manager`)

---

## 2. Dataset Ingestion & Validation (`/api/datasets`) — Role: `DATA_ENGINEER`

| Method | Path | Content-Type | Description |
| --- | --- | --- | --- |
| `POST` | `/api/datasets/validate` | `multipart/form-data` (`file`) | Parses CSV, proposes column mappings via ML service, validates rows, returns `DatasetValidationResultDto` without persisting. |
| `POST` | `/api/datasets` | `multipart/form-data` (`file`, `name?`, `customer?`, `description?`, `effectiveDate?`) | Parses and validates the CSV, persists dataset + suggested `column_mappings` + `mapping_value_rules` + `validation_issues`. Exact canonical headers and unique curated synonyms are auto-confirmed. Fuzzy, unknown, and ambiguous mappings stay pending. Returns `201 Created` `DatasetUploadResultDto`. |
| `GET` | `/api/datasets/current` | `application/json` | Returns latest `DatasetSummaryDto` for the current organization, or JSON `null`. |
| `GET` | `/api/datasets` | `application/json` | Lists all `DatasetSummaryDto` records for the current organization. |
| `GET` | `/api/datasets/{id}` | `application/json` | Fetches a dataset by UUID or code (e.g. `ds-0001`). |
| `GET` | `/api/datasets/{id}/issues` | `application/json` | Lists quarantined row `ValidationIssueDto` entries for a dataset. |
| `POST` | `/api/datasets/{id}/score` | `application/json` | Runs validation + batch ML scoring on an approved dataset and returns `ScoringRunSummaryDto`. |

---

## 3. Mapping Approval & Scoring Gate (`/api/mapping`) — Role: `DATA_ENGINEER`

| Method | Path | Request Body | Description |
| --- | --- | --- | --- |
| `GET` | `/api/mapping?datasetId=` | — | Returns `MappingResponseDto` (`fields`, `progress`, `targetOptions`, `valueRules`, `dataset`, `dataSource`). |
| `PATCH` | `/api/mapping/{fieldId}` | `{ "target"?, "approved"? }` | Reassigns canonical target (rejects duplicate targets) or updates approval flag. |
| `POST` | `/api/mapping/{fieldId}/approve` | `{ "approved": true \| false }` | Marks a single column mapping approved or pending; rejects approving `"unmapped"`. |
| `PATCH` | `/api/mapping/value-rules/{ruleId}` | `{ "targetValue": "INPATIENT" \| "ED" \| "OUTPATIENT" \| "NONE" }` | Updates an `encounter_type` value normalization rule. |
| `POST` | `/api/mapping/approve?datasetId=` | — | Data Engineer's final scoring confirmation. Enforces all 9 required canonical fields are confirmed (`400` otherwise), validates valid rows, calls `/ml/predict/batch`, persists `members` and `risk_predictions`, and returns `PipelineStateDto`. |

Required canonical targets (`9` total):
`member_id`, `age`, `previous_admissions_12m`, `ed_visits_90d`, `outpatient_visits_12m`, `chronic_condition_count`, `diabetes`, `hypertension`, `medication_adherence`.

Optional canonical targets (`4` total):
`healthcare_access_barrier`, `hba1c_last`, `encounter_type`, `snapshot_date`.

---

## 4. Care Worklist, Member Detail, Evidence & Audit

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/pipeline` | Authenticated | Current 4-step pipeline status (`Upload`, `Map`, `Score`, `Worklist`). |
| `GET` | `/api/home` | `CARE_MANAGER` | Dashboard KPI cards, top 4 high-risk member previews, recent mapping approvals, weekly outreach capacity, model comparison & provenance. |
| `GET` | `/api/members` | `CARE_MANAGER` | Paginated worklist (`tier`, `status`, `q`, `sort`, `page`, `pageSize`). |
| `GET` | `/api/members/{id}` | `CARE_MANAGER` | Member risk detail, cohort rank, additive feature reasons, notes, and latest outreach plan. |
| `POST` | `/api/members/{id}/review` | `CARE_MANAGER` | Marks member reviewed (`last_reviewed_at`) and writes an audit event. |
| `POST` | `/api/members/{id}/outreach` | `CARE_MANAGER` | Body `{ "owner", "dueDate", "channel": "phone" \| "visit" }`. Saves an intervention and assigns member owner. |
| `POST` | `/api/members/{id}/notes` | `CARE_MANAGER` | Body `{ "body" }`. Appends a care-team note and records an audit event. |
| `GET` | `/api/care-managers` | `CARE_MANAGER` | Lists care manager names in the current organization. |
| `PUT` | `/api/settings/capacity` | `CARE_MANAGER` | Body `{ "value": 1..500 }`. Updates organization weekly outreach capacity. |
| `GET` | `/api/evidence` | Authenticated | Model evaluation report (`stats`, `caughtCurve`, `calibration`, `measuredNote`, `modelProvenance`). |
| `GET` | `/api/audit` | Authenticated | Chronological `AuditEntryDto[]` for the current organization. |

---

## 5. Internal FastAPI ML Service (`http://localhost:8000`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness check (`{ "status": "ok" }`). |
| `GET` | `/ready` | Readiness check verifying trained pipeline & evaluation artifacts are loaded. |
| `GET` | `/ml/model-info` | Model name, version, prediction horizon, feature list, and training timestamp. |
| `GET` | `/ml/evaluation` | Held-out synthetic evaluation JSON (`ml-service/artifacts/evaluation_report.json`). |
| `POST` | `/ml/mapping/suggest` | Input `{ "headers": [...] }`; returns exact/synonym/RapidFuzz mapping suggestions. |
| `POST` | `/ml/validate` | Input `{ "rows", "mappings", "encounterRules" }`; separates valid vs quarantined rows and emits structured issues. |
| `POST` | `/ml/predict/batch` | Input `{ "rows", "highThreshold", "mediumThreshold" }`; returns calibrated probabilities, 0–100 risk scores, tiers, and top-4 per-member feature reason contributions. |
