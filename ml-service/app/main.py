from __future__ import annotations

from contextlib import asynccontextmanager
import os
import hmac
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict
from typing import Any

from app.mapping import suggest_mappings
from app.schema import (
    MappingSuggestRequest,
    MappingSuggestResponse,
    PredictBatchRequest,
    PredictBatchResponse,
    ValidateRequest,
    ValidateResponse,
)
from app.scoring import DEFAULT_EVAL_PATH, DEFAULT_MODEL_PATH, ModelRegistry
from app.validation import validate_rows
from app.disease_risk import DiseaseRiskRegistry

model_path = Path(os.environ.get("MODEL_ARTIFACT_PATH", str(DEFAULT_MODEL_PATH)))
eval_path = Path(os.environ.get("EVAL_REPORT_PATH", str(DEFAULT_EVAL_PATH)))
registry = ModelRegistry(model_path=model_path, eval_path=eval_path)
disease_registry = DiseaseRiskRegistry()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        registry.load()
    except FileNotFoundError:
        # /ready reports 503 if artifacts are missing; train.py must be run first.
        pass
    disease_registry.load()
    yield


app = FastAPI(
    title="RiskLens ML Service",
    version="1.0.0",
    description="Synthetic hospitalisation-risk ML inference, schema mapping, and row validation service.",
    lifespan=lifespan,
)


@app.middleware('http')
async def protect_model_routes(request: Request, call_next):
    # Local development may omit the token. Deployments should configure it.
    token = os.environ.get('ML_SERVICE_TOKEN', '')
    if token and request.url.path.startswith('/ml/'):
        supplied = request.headers.get('X-RiskLens-Service-Token', '')
        if not hmac.compare_digest(token, supplied):
            return JSONResponse(status_code=401, content={'detail': 'Service authentication required.'})
    return await call_next(request)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready")
def ready() -> dict[str, str]:
    if not registry.is_ready:
        raise HTTPException(status_code=503, detail="Model artifacts not loaded. Run train.py first.")
    return {"status": "ready", "modelVersion": registry.model_info()["modelVersion"]}


@app.get("/ml/model-info")
def model_info() -> dict:
    if not registry.is_ready:
        raise HTTPException(status_code=503, detail="Model artifact not loaded.")
    return registry.model_info()


@app.post("/ml/mapping/suggest", response_model=MappingSuggestResponse)
def ml_mapping_suggest(payload: MappingSuggestRequest) -> MappingSuggestResponse:
    return suggest_mappings(payload.headers)


@app.post("/ml/validate", response_model=ValidateResponse)
def ml_validate(payload: ValidateRequest) -> ValidateResponse:
    return validate_rows(payload.rows, payload.mappings, payload.encounterRules, summary_only=payload.summaryOnly)


@app.post("/ml/predict/batch", response_model=PredictBatchResponse)
def ml_predict_batch(payload: PredictBatchRequest) -> PredictBatchResponse:
    if not registry.is_ready:
        raise HTTPException(status_code=503, detail="Model artifact not loaded.")
    if payload.mediumThreshold >= payload.highThreshold:
        raise HTTPException(status_code=422, detail="mediumThreshold must be strictly less than highThreshold.")
    try:
        return registry.predict_batch(
            payload.rows,
            high_threshold=payload.highThreshold,
            medium_threshold=payload.mediumThreshold,
        )
    except KeyError as exc:
        raise HTTPException(status_code=422, detail=f"Missing required canonical feature: {exc}") from exc


@app.get("/ml/evaluation")
def ml_evaluation() -> dict:
    if not registry.is_ready:
        raise HTTPException(status_code=503, detail="Evaluation report not loaded.")
    return registry.evaluation_report()


class DiseaseScoreRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    modelId: str
    features: dict[str, Any]
    cohortConfirmed: bool


class DiseaseBatchRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    modelId: str
    rows: list[dict[str, Any]]
    cohortConfirmed: bool


@app.get('/ml/disease-risk/models')
def disease_models() -> dict:
    return disease_registry.catalog()


@app.post('/ml/disease-risk/score')
def disease_score(payload: DiseaseScoreRequest) -> dict:
    if not payload.cohortConfirmed:
        raise HTTPException(status_code=422, detail='Confirm the encounter meets the model cohort criteria.')
    try:
        return disease_registry.score(payload.modelId, payload.features)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=503, detail='Disease model is unavailable.') from exc


@app.post('/ml/disease-risk/score-batch')
def disease_score_batch(payload: DiseaseBatchRequest) -> dict:
    from app.disease_risk import validate_features

    if not payload.cohortConfirmed or not 1 <= len(payload.rows) <= 250:
        raise HTTPException(status_code=422, detail='Confirm the cohort and provide 1–250 rows.')
    try:
        for row in payload.rows:
            validate_features(row)
        return {'results': [{'rowNumber': index, **disease_registry.score(payload.modelId, row)}
                            for index, row in enumerate(payload.rows, start=1)]}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(status_code=503, detail='Disease model is unavailable.') from exc
