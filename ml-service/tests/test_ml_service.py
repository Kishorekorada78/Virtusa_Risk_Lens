from __future__ import annotations

from pathlib import Path
import runpy
import numpy as np
import pandas as pd
import pytest
from fastapi import HTTPException

from app.main import (
    health,
    ml_evaluation,
    ml_mapping_suggest,
    ml_predict_batch,
    ml_validate,
    model_info,
    ready,
    registry,
)
from app.schema import MappingSuggestRequest, PredictBatchRequest, ValidateRequest

REPO_ROOT = Path(__file__).resolve().parent.parent.parent

@pytest.fixture(scope="module")
def demo_files(tmp_path_factory):
    """Use the original sample generator without relying on a local Downloads folder."""
    directory = tmp_path_factory.mktemp("risklens_demo")
    generator = runpy.run_path(str(REPO_ROOT / "scripts" / "generate_synthetic_data.py"))
    cohort = generator["_generate_cohort"]
    for name, seed, count, prefix, transform in [
        ("a", 101, 500, "MBR-A", None),
        ("b", 202, 500, "MBR-B", "_to_customer_b_schema"),
        ("invalid", 303, 18, "MBR-ERR", "_build_invalid_dataset"),
    ]:
        frame = cohort(np.random.default_rng(seed), n=count, id_prefix=prefix, include_target=False)
        if transform:
            frame = generator[transform](frame)
        frame.to_csv(directory / f"customer_{name}.csv", index=False)
    return directory


def _ensure_loaded() -> None:
    if not registry.is_ready:
        registry.load()


def test_health_and_ready():
    _ensure_loaded()
    assert health() == {"status": "ok"}
    r = ready()
    assert r["status"] == "ready"
    assert r["modelVersion"] == "risklens-logreg-v1.0-synthetic"


def test_model_info_and_evaluation():
    _ensure_loaded()
    info = model_info()
    assert info["modelVersion"] == "risklens-logreg-v1.0-synthetic"
    assert info["predictionHorizon"] == "365 days"

    ev = ml_evaluation()
    assert 0.6 <= ev["testMetrics"]["rocAuc"] <= 0.99
    assert len(ev["calibration"]) == 5
    assert len(ev["caughtCurve"]) > 0


def test_mapping_suggest_for_customer_b(demo_files):
    _ensure_loaded()
    headers = list(pd.read_csv(demo_files / "customer_b.csv", nrows=1).columns)
    res = ml_mapping_suggest(MappingSuggestRequest(headers=headers))
    assert res.missingRequiredTargets == []
    by_source = {s.source: s.target for s in res.suggestions}
    assert by_source["subscriber_id"] == "member_id"
    assert by_source["prior_ip_admits_12m"] == "previous_admissions_12m"
    assert by_source["er_visits_90d"] == "ed_visits_90d"


def test_validate_quarantines_invalid_rows(demo_files):
    _ensure_loaded()
    df = pd.read_csv(demo_files / "customer_invalid.csv", keep_default_na=False)
    res = ml_validate(ValidateRequest(rows=df.to_dict(orient="records"), mappings={}))
    assert res.allPassed is False
    assert res.quality.quarantinedRowCount >= 8
    assert res.quality.validRowCount > 0
    codes = {issue.code for issue in res.issues}
    assert "DUPLICATE_MEMBER_ID" in codes
    assert "UNSUPPORTED_CATEGORY" in codes


def test_validation_summary_omits_row_copies(demo_files):
    df = pd.read_csv(demo_files / "customer_invalid.csv", keep_default_na=False)
    rows = df.to_dict(orient="records")
    full = ml_validate(ValidateRequest(rows=rows))
    summary = ml_validate(ValidateRequest(rows=rows, summaryOnly=True))
    assert summary.quality == full.quality
    assert summary.issues == full.issues
    assert summary.validRows == []
    assert summary.quarantinedRows == []


def test_predict_batch_is_deterministic_and_calibrated(demo_files):
    _ensure_loaded()
    df = pd.read_csv(demo_files / "customer_a.csv", keep_default_na=False).head(10)
    val = ml_validate(ValidateRequest(rows=df.to_dict(orient="records"), mappings={}))
    assert val.allPassed is True

    r1 = ml_predict_batch(PredictBatchRequest(rows=val.validRows))
    r2 = ml_predict_batch(PredictBatchRequest(rows=val.validRows))
    assert r1.predictions == r2.predictions
    assert len(r1.predictions) == 10
    for pred in r1.predictions:
        assert 0.0 <= pred.riskProbability <= 1.0
        assert pred.tier in {"high", "medium", "lower"}
        assert len(pred.reasons) > 0


def test_predict_batch_rejects_invalid_thresholds(demo_files):
    _ensure_loaded()
    df = pd.read_csv(demo_files / "customer_a.csv", keep_default_na=False).head(2)
    val = ml_validate(ValidateRequest(rows=df.to_dict(orient="records"), mappings={}))
    with pytest.raises(HTTPException) as exc:
        ml_predict_batch(PredictBatchRequest(rows=val.validRows, highThreshold=40, mediumThreshold=50))
    assert exc.value.status_code == 422
