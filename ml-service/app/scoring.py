from __future__ import annotations

import json
from pathlib import Path
from typing import Any
import joblib
import numpy as np
import pandas as pd

from app.schema import (
    FEATURE_COLUMNS_CATEGORICAL,
    FEATURE_COLUMNS_NUMERIC,
    MemberPrediction,
    PredictBatchResponse,
    ReasonContribution,
)

ML_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_PATH = ML_ROOT / "artifacts" / "risklens_pipeline.joblib"
DEFAULT_EVAL_PATH = ML_ROOT / "artifacts" / "evaluation_report.json"

BASE_FEATURE_LABELS = {
    "num__age": ("age", "Age risk contribution"),
    "num__previous_admissions_12m": ("previous_admissions_12m", "Prior inpatient admissions (12m)"),
    "num__ed_visits_90d": ("ed_visits_90d", "ED visits in trailing 90 days"),
    "num__outpatient_visits_12m": ("outpatient_visits_12m", "Outpatient / PCP follow-up visits (12m)"),
    "num__chronic_condition_count": ("chronic_condition_count", "Active chronic conditions"),
    "num__diabetes": ("diabetes", "Diabetes indicator"),
    "num__hypertension": ("hypertension", "Hypertension indicator"),
    "num__medication_adherence": ("medication_adherence", "Medication adherence (PDC)"),
    "num__healthcare_access_barrier": ("healthcare_access_barrier", "Healthcare access barrier"),
    "num__hba1c_last": ("hba1c_last", "Latest HbA1c reading"),
}


def _age_band(age_val: Any) -> str:
    try:
        age = int(round(float(age_val)))
    except (TypeError, ValueError):
        return "Unknown"
    if age < 35:
        return "18–34"
    if age < 45:
        return "35–44"
    if age < 55:
        return "45–54"
    if age < 65:
        return "55–64"
    if age < 75:
        return "65–74"
    if age < 85:
        return "75–84"
    return "85+"


def _feature_detail(key: str, raw: dict[str, Any], direction: str) -> str:
    val = raw.get(key)
    if key == "ed_visits_90d":
        return f"{val} emergency-department visit(s) recorded in trailing 90 days."
    if key == "previous_admissions_12m":
        return f"{val} inpatient admission(s) recorded in trailing 12 months."
    if key == "outpatient_visits_12m":
        return f"{val} outpatient/primary-care visit(s) recorded in trailing 12 months."
    if key == "chronic_condition_count":
        return f"{val} chronic condition(s) recorded on file."
    if key == "medication_adherence":
        return f"180-day medication adherence ratio of {val} ({'supports protection' if direction == 'lowers' else 'refill gap risk'})."
    if key == "healthcare_access_barrier":
        return "Access/transportation barrier flag active." if val == 1 else "No access barrier flag recorded."
    if key == "diabetes":
        return "Diabetes diagnosis flag present." if val == 1 else "No diabetes diagnosis flag."
    if key == "hypertension":
        return "Hypertension diagnosis flag present." if val == 1 else "No hypertension diagnosis flag."
    if key == "hba1c_last":
        return f"Latest recorded HbA1c value: {val}%."
    if key == "age":
        return f"Member age ({val} years) contribution in linear model."
    return f"Observed value: {val}."


class ModelRegistry:
    """Loads the trained Joblib pipeline once and serves deterministic predictions + evaluation."""

    def __init__(self, model_path: Path = DEFAULT_MODEL_PATH, eval_path: Path = DEFAULT_EVAL_PATH) -> None:
        self.model_path = model_path
        self.eval_path = eval_path
        self.bundle: dict[str, Any] | None = None
        self.evaluation: dict[str, Any] | None = None

    def load(self) -> None:
        if not self.model_path.exists():
            raise FileNotFoundError(f"Trained model artifact missing: {self.model_path}")
        if not self.eval_path.exists():
            raise FileNotFoundError(f"Evaluation report missing: {self.eval_path}")
        self.bundle = joblib.load(self.model_path)
        self.evaluation = json.loads(self.eval_path.read_text(encoding="utf-8"))

    @property
    def is_ready(self) -> bool:
        return self.bundle is not None and self.evaluation is not None

    def model_info(self) -> dict[str, Any]:
        if not self.bundle:
            raise RuntimeError("Model artifact is not loaded.")
        return {
            "modelName": self.bundle["modelName"],
            "modelVersion": self.bundle["modelVersion"],
            "predictionHorizon": self.bundle["predictionHorizon"],
            "trainedAt": self.bundle["trainedAt"],
            "dataOrigin": self.bundle.get("dataOrigin", "synthetic"),
            "featureColumns": self.bundle["featureColumns"],
            "disclaimer": "Synthetic demonstration model for software engineering validation only; not clinically validated.",
        }

    def evaluation_report(self) -> dict[str, Any]:
        if not self.evaluation:
            raise RuntimeError("Evaluation report is not loaded.")
        return self.evaluation

    def predict_batch(
        self,
        rows: list[dict[str, Any]],
        high_threshold: int = 65,
        medium_threshold: int = 40,
    ) -> PredictBatchResponse:
        if not self.bundle:
            raise RuntimeError("Model artifact is not loaded.")

        pipeline = self.bundle["pipeline"]
        prep = pipeline.named_steps["prep"]
        clf = pipeline.named_steps["clf"]
        feature_names_out = self.bundle["featureNamesOut"]
        coefs = clf.coef_[0]

        feature_cols = FEATURE_COLUMNS_NUMERIC + FEATURE_COLUMNS_CATEGORICAL
        frame_rows = []
        for r in rows:
            cleaned = {col: r.get(col) for col in feature_cols}
            if cleaned.get("encounter_type") is None:
                cleaned["encounter_type"] = "none"
            frame_rows.append(cleaned)

        df = pd.DataFrame(frame_rows, columns=feature_cols)
        probs = pipeline.predict_proba(df)[:, 1]
        X_trans = prep.transform(df)

        predictions: list[MemberPrediction] = []
        for idx, raw in enumerate(rows):
            prob = float(probs[idx])
            score = int(np.clip(round(prob * 100.0), 0, 100))
            tier = "high" if score >= high_threshold else ("medium" if score >= medium_threshold else "lower")

            contribs = X_trans[idx] * coefs
            grouped: dict[str, dict[str, Any]] = {}
            for fname, cval in zip(feature_names_out, contribs):
                if fname in BASE_FEATURE_LABELS:
                    key, label = BASE_FEATURE_LABELS[fname]
                    grouped[key] = {"label": label, "contrib": float(cval)}
                elif fname.startswith("cat__encounter_type_"):
                    existing = grouped.get("encounter_type", {"label": "Recent encounter type", "contrib": 0.0})
                    existing["contrib"] += float(cval)
                    grouped["encounter_type"] = existing

            ranked = sorted(grouped.items(), key=lambda kv: abs(kv[1]["contrib"]), reverse=True)
            max_abs = max((abs(kv[1]["contrib"]) for kv in ranked), default=1e-6) or 1e-6

            reasons: list[ReasonContribution] = []
            for key, info in ranked[:6]:
                c = info["contrib"]
                if abs(c) < 1e-4:
                    continue
                direction = "raises" if c > 0 else "lowers"
                weight = round(min(1.0, max(0.05, abs(c) / max_abs * 0.35)), 2)
                reasons.append(
                    ReasonContribution(
                        id=key,
                        label=info["label"],
                        direction=direction,
                        weight=weight,
                        detail=_feature_detail(key, raw, direction),
                    )
                )

            top_raises = [r.label.lower() for r in reasons if r.direction == "raises"][:2]
            top_lowers = [r.label.lower() for r in reasons if r.direction == "lowers"][:1]
            summary_parts = [f"Estimated {self.bundle['predictionHorizon']} risk score {score}/100 ({prob:.1%} probability)."]
            if top_raises:
                summary_parts.append(f"Primary upward drivers: {', '.join(top_raises)}.")
            if top_lowers:
                summary_parts.append(f"Main offsetting factor: {top_lowers[0]}.")

            ed_visits = int(round(float(raw.get("ed_visits_90d") or 0)))
            chronic = int(round(float(raw.get("chronic_condition_count") or 0)))

            predictions.append(
                MemberPrediction(
                    memberId=str(raw["member_id"]),
                    ageBand=_age_band(raw.get("age")),
                    riskProbability=round(prob, 4),
                    riskScore=score,
                    tier=tier,  # type: ignore[arg-type]
                    reasons=reasons,
                    summary=" ".join(summary_parts),
                    visitCount90d=ed_visits,
                    chronicCount=chronic,
                )
            )

        return PredictBatchResponse(
            modelName=self.bundle["modelName"],
            modelVersion=self.bundle["modelVersion"],
            predictionHorizon=self.bundle["predictionHorizon"],
            thresholds={"high": high_threshold, "medium": medium_threshold},
            scoredCount=len(predictions),
            predictions=predictions,
        )
