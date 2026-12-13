# RiskLens Week 1 Implementation Progress (`docs/PROGRESS.md`)

_Updated after completing backend REST controllers, JUnit/MockMvc test suite, frontend HTTP auth/proxy wiring, Docker Compose orchestration, and API/model documentation._

---

## 1. Completed Implementation

### 1.1 React Frontend & Auth/API Integration (`src/`, `vite.config.ts`)
- **Theme & UI preserved**: Emerald Cobalt Classic theme (`#059669`, `#2563EB`, `#0F172A`, `#F8FAFC`) in `src/index.css`, Manrope/Inter fonts, existing routes, components, and animations intact.
- **Navigation & Glassmorphism**:
  - `src/components/layout/AppShell.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/SidebarNav.tsx`: 3-state animated desktop sidebar (`expanded`, `collapsed`, `hidden`), `localStorage` persistence, `inert`/`aria-hidden` focus protection, top-bar restore toggle, mobile `Sheet` drawer, and `.nav-glass` subtle glassmorphism.
- **API & Auth Wiring**:
  - `vite.config.ts`: `/api` dev proxy targeting `http://localhost:8080` (overridable via `VITE_DEV_PROXY_TARGET`).
  - `src/services/api/client.ts`, `src/services/api/http.ts`, `src/services/api/index.ts`, `src/services/api/hooks.ts`: typed `HttpRiskLensApi` + `httpAuth` (`me`, `csrf`, `login`, `register`, `logout`) with automatic `X-XSRF-TOKEN` prefetch/forwarding, `credentials: 'include'`, `null`-safe `/datasets/current` handling, and explicit `VITE_API_MODE` (`mock` | `http`) switch.
  - `src/services/session.tsx`, `src/components/layout/guards.tsx`, `src/pages/LoginPage.tsx`, `src/pages/RegisterPage.tsx`: hydrates session via `GET /api/auth/me` in `http` mode, clears TanStack Query cache on sign-in/sign-out, enforces role redirects, and preserves full mock mode when `VITE_API_MODE=mock`.
  - `.env.example`: documents `VITE_API_MODE`, `VITE_API_BASE_URL`, `VITE_DEV_PROXY_TARGET`, PostgreSQL, ML service, threshold, and demo seed variables.

### 1.2 Synthetic Data & Python ML Service (`scripts/`, `data/`, `ml-service/`)
- **Synthetic Data Generator**: `scripts/generate_synthetic_data.py`
  - `data/synthetic/synthetic_training.csv`: 5,000 rows (`hospitalization_within_365_days` rate `0.207`).
  - `data/demo/customer_a.csv`: 500 rows (canonical schema, no target column).
  - `data/demo/customer_b.csv`: 500 rows (compatible features with alternate column names for synonym/RapidFuzz testing).
  - `data/demo/customer_invalid.csv`: 18 deliberately invalid rows (missing IDs, duplicates, out-of-range values, wrong types, incompatible units, unsupported categories, invalid dates).
- **ML Training & Artifacts**: `ml-service/train.py`
  - Fitted preprocessing (`SimpleImputer`, `StandardScaler`, `OneHotEncoder`) strictly on 3,000-row training split; compared Logistic Regression (`val ROC AUC = 0.7629`) vs Random Forest (`val ROC AUC = 0.7480`) on 1,000-row validation split.
  - Held-out 1,000-row test split (`207` synthetic events): `ROC AUC = 0.7438`, `PR-AUC = 0.4843`, `Brier score = 0.1395`, `meanCalibrationGap = 0.021`, top-5% capture `36 / 207` (`17.4%`) vs `10 / 207` (`4.8%`) random baseline.
  - Saved `ml-service/artifacts/risklens_pipeline.joblib` and `ml-service/artifacts/evaluation_report.json`.
- **FastAPI Microservice & Tests**:
  - `ml-service/app/schema.py`, `mapping.py`, `validation.py`, `scoring.py`, `main.py` implementing `/health`, `/ready`, `/ml/model-info`, `/ml/mapping/suggest`, `/ml/validate`, `/ml/predict/batch`, and `/ml/evaluation`.
  - `ml-service/tests/test_ml_service.py`: **6/6 tests passing**.

### 1.3 Spring Boot Backend (`backend/`)
- **Build & Migration Configuration**:
  - `backend/pom.xml` (Spring Boot `3.4.5`, Java `21`, Spring Web, Data JPA, Security, Validation, Flyway + `flyway-database-postgresql`, PostgreSQL driver, `commons-csv:1.12.0`, `maven-dependency-plugin` + `maven-surefire-plugin` ByteBuddy agent config for JDK 21+ Mockito).
  - `backend/Dockerfile`, `backend/src/main/resources/application.yml`, Maven Wrapper (`backend/mvnw`, `backend/mvnw.cmd`).
  - Flyway schema `backend/src/main/resources/db/migration/V1__initial_schema.sql` defining all 13 tables (`organizations`, `users`, `datasets`, `column_mappings`, `mapping_value_rules`, `validation_issues`, `members`, `model_versions`, `scoring_runs`, `risk_predictions`, `interventions`, `member_notes`, `audit_events`).
- **Controllers, Services, Entities & Tests**:
  - `web/`: `GlobalExceptionHandler.java`, `AuthController.java`, `DatasetController.java`, `MappingController.java`, `WorklistController.java`.
  - `service/`: `CurrentUserService.java`, `AuditService.java`, `CsvParserService.java`, `DatasetService.java`, `MappingService.java`, `WorklistService.java`.
  - `backend/src/test/java/com/risklens/`: `CsvParserServiceTest` (5 tests), `MappingServiceTest` (4 tests), `SecurityAndControllerWebTest` (5 tests) — **14/14 tests passing**.

### 1.4 Orchestration & Documentation
- `docker-compose.yml`: PostgreSQL 16 (`5432`, persistent `risklens_pgdata` volume + healthcheck), `ml-service` (`8000` + healthcheck), `backend` (`8080`).
- `docs/API_CONTRACT.md`: Full REST API, session/CSRF, and internal ML service contract.
- `docs/MODEL_CARD.md`: Synthetic training/evaluation metrics, calibration quintiles, explainability method, and operational guardrails.

---

## 2. Verification Results (Latest Run)

1. **Frontend (`npm run typecheck && npm run build`)**: **Passed** (`tsc -b` exited `0`; `vite build` transformed 2,754 modules in 21.75s with 0 errors).
2. **ML Service (`pytest ml-service/tests/test_ml_service.py`)**: **Passed** (`6 passed in 14.34s`).
3. **Backend (`mvnw.cmd test` with `JAVA_HOME=C:\Program Files\Java\jdk-22`)**: **Passed** (`14 tests run, 0 failures, 0 errors, 0 skipped`).

---

## 3. Remaining Live Runtime Step (Requires Running Docker Desktop / PostgreSQL)

- Docker Desktop daemon is not currently running on the host (`//./pipe/docker_engine` unavailable), and `psql` is not installed natively.
- Once Docker Desktop is started, run the full stack and end-to-end smoke verification:
  1. `docker compose up -d --build` (starts PostgreSQL 16, FastAPI ML service, and Spring Boot backend).
  2. Set `VITE_API_MODE=http` in `.env` and run `npm run dev` (serves frontend on `http://localhost:5173` proxying `/api` to `:8080`).
  3. Sign in as `engineer@risklens.local` (`RiskLensDemo!2026`), upload `data/demo/customer_a.csv`, `customer_b.csv`, and `customer_invalid.csv`, approve mappings, score, and verify worklist/notes/outreach/audit persistence as `care@risklens.local`.
