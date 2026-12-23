# RiskLens

For the shared engineer-to-care-manager workflow, see [Step 2 research worklist](docs/RESEARCH_WORKFLOW.md).
For evaluating a separately sourced cohort, see [Step 3 independent evaluation](docs/EXTERNAL_VALIDATION.md).
For the public MIMIC-IV demo feasibility findings, see [Step 4 source assessment](docs/MIMIC_FEASIBILITY.md).
For source schema checks and reviewer sign-off, see [Step 5 mapping review](docs/MIMIC_MAPPING_REVIEW.md).
For the gated local extraction pipeline, see [Step 6 reviewed extraction](docs/REVIEWED_EXTRACTION.md).

RiskLens is a care-team research workspace with a React frontend, Spring Boot backend, PostgreSQL and a FastAPI scoring service.

## Disease risk research

The workspace provides type 1 diabetes, type 2 or unspecified diabetes, and hypertension-with-diabetes models for recorded readmission under 30 days after discharge. These historical models have limited performance and are not clinically validated. See [the research workflow and results](docs/DISEASE_RISK.md) for cohort definitions, data attribution, training, CSV examples and registration invitations.

The older upload and worklist pipeline uses a separate synthetic-trained 365-day model for demonstration. Its outputs are not disease-specific clinical predictions.

See [DeepSeek integration guidance](docs/DEEPSEEK.md) for an optional, non-patient text use case.

## Run locally

Install Java 17+, Node.js and Python 3.12. Configure `DATABASE_URL` with the pooled Neon PostgreSQL connection string and `DATABASE_URL_UNPOOLED` with the direct connection string in the ignored root `.env` file. Keep both private. The backend reads this file when started from `backend` or the repository root. Flyway applies pending migrations to the direct connection on startup. Review migrations and back up the target database before starting against production. The following PowerShell commands assume the repository root and separate terminals.

```powershell
# ML service
Set-Location .\ml-service
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
# Backend
Set-Location .\backend
.\mvnw.cmd spring-boot:run
```

```powershell
# Frontend
Set-Location .\frontend
npm install
npm run dev
```

Open http://localhost:5173. Data Engineers sign up with a name such as example_name@dataengineer.com (one engineer per organization). Care Managers request approval from their organization’s Data Engineer. The demo engineer uses example_name@dataengineer.com with the existing demo password. Domain validation does not verify mailbox ownership. For a local-only demonstration, set `RISKLENS_DEMO_SEED=true` before starting the backend. Disable demo seeding for deployments. The backend expects the ML service at `http://localhost:8000` unless `ML_SERVICE_URL` is set.

Alternatively, `docker compose up -d --build` starts the ML service and backend using the Neon URLs from `.env`. Start the frontend separately. Set `ML_SERVICE_TOKEN` to the same strong secret for both services and keep the ML service private in deployments.

## Verify

```powershell
Set-Location .\frontend
npm run build
```

```powershell
Set-Location .\backend
.\mvnw.cmd test
```

```powershell
Set-Location .\ml-service
.\.venv\Scripts\python.exe -m pytest -q
```

Workspace appearance is available in Settings for both roles. Choose a colour palette and a surface style independently. Choices are saved on the current device and leave the gateway and authentication pages unchanged.
