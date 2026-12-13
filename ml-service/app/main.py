from __future__ import annotations

from contextlib import asynccontextmanager
import os
from pathlib import Path
from fastapi import FastAPI, HTTPException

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

model_path = Path(os.environ.get("MODEL_ARTIFACT_PATH", str(DEFAULT_MODEL_PATH)))
eval_path = Path(os.environ.get("EVAL_REPORT_PATH", str(DEFAULT_EVAL_PATH)))
registry = ModelRegistry(model_path=model_path, eval_path=eval_path)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        registry.load()
    except FileNotFoundError:
        # /ready reports 503 if artifacts are missing; train.py must be run first.
        pass
    yield


app = FastAPI(
    title="RiskLens ML Service",
    version="1.0.0",
    description="Synthetic hospitalisation-risk ML inference, schema mapping, and row validation service.",
    lifespan=lifespan,
)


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
    return validate_rows(payload.rows, payload.mappings, payload.encounterRules)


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
