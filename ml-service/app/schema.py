from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

CANONICAL_FIELDS: list[dict[str, Any]] = [
    {
        "target": "member_id",
        "label": "Member identifier",
        "description": "Primary unique identifier for each member.",
        "required": True,
        "type": "string",
        "synonyms": ["member_id", "subscriber_id", "patient_id", "mbr_id", "enrollee_id", "id"],
    },
    {
        "target": "age",
        "label": "Age (years)",
        "description": "Member age in years (18–120).",
        "required": True,
        "type": "int",
        "min": 0,
        "max": 120,
        "synonyms": ["age", "member_age", "member_age_years", "age_years", "patient_age"],
    },
    {
        "target": "previous_admissions_12m",
        "label": "Previous inpatient admissions (12m)",
        "description": "Count of inpatient admissions in the trailing 12 months.",
        "required": True,
        "type": "int",
        "min": 0,
        "max": 50,
        "synonyms": ["previous_admissions_12m", "prior_ip_admits_12m", "ip_admits_12m", "inpatient_admits", "admissions_12m"],
    },
    {
        "target": "ed_visits_90d",
        "label": "ED visits (90d)",
        "description": "Emergency department visits in the trailing 90 days.",
        "required": True,
        "type": "int",
        "min": 0,
        "max": 60,
        "synonyms": ["ed_visits_90d", "er_visits_90d", "ed_visits_quarter", "emergency_visits_90d", "ed_visits"],
    },
    {
        "target": "outpatient_visits_12m",
        "label": "Outpatient / PCP visits (12m)",
        "description": "Ambulatory and primary-care visits in the trailing 12 months.",
        "required": True,
        "type": "int",
        "min": 0,
        "max": 200,
        "synonyms": ["outpatient_visits_12m", "pcp_ambulatory_visits_12m", "pcp_visits_12m", "ambulatory_visits", "outpatient_visits"],
    },
    {
        "target": "chronic_condition_count",
        "label": "Chronic condition count",
        "description": "Count of active chronic diagnoses on file.",
        "required": True,
        "type": "int",
        "min": 0,
        "max": 40,
        "synonyms": ["chronic_condition_count", "chronic_dx_cnt", "chronic_count", "chronic_conditions"],
    },
    {
        "target": "diabetes",
        "label": "Diabetes indicator",
        "description": "Binary indicator (0 or 1) for diabetes diagnosis.",
        "required": True,
        "type": "binary",
        "synonyms": ["diabetes", "has_diabetes_flag", "diabetes_flag", "dm_flag"],
    },
    {
        "target": "hypertension",
        "label": "Hypertension indicator",
        "description": "Binary indicator (0 or 1) for hypertension diagnosis.",
        "required": True,
        "type": "binary",
        "synonyms": ["hypertension", "has_htn_flag", "htn_flag", "hypertension_flag"],
    },
    {
        "target": "medication_adherence",
        "label": "Medication adherence (0–1 ratio)",
        "description": "Proportion of days covered over trailing 180 days (0.0 to 1.0).",
        "required": True,
        "type": "float",
        "min": 0.0,
        "max": 1.0,
        "synonyms": ["medication_adherence", "med_adherence_ratio", "pdc_adherence", "adherence_ratio"],
    },
    {
        "target": "healthcare_access_barrier",
        "label": "Healthcare access barrier flag",
        "description": "Binary indicator (0 or 1) for transportation or access barriers.",
        "required": False,
        "type": "binary",
        "synonyms": ["healthcare_access_barrier", "transport_access_barrier", "access_barrier_flag", "transport_flags"],
    },
    {
        "target": "hba1c_last",
        "label": "Most recent HbA1c (%)",
        "description": "Latest recorded HbA1c percentage (3.0–20.0).",
        "required": False,
        "type": "float",
        "min": 3.0,
        "max": 20.0,
        "synonyms": ["hba1c_last", "latest_a1c_pct", "a1c_last", "hba1c"],
    },
    {
        "target": "encounter_type",
        "label": "Latest encounter type",
        "description": "Canonical encounter category (inpatient, emergency, outpatient, none).",
        "required": False,
        "type": "category",
        "allowed": ["inpatient", "emergency", "ed", "outpatient", "none"],
        "synonyms": ["encounter_type", "enc_category", "visit_type", "latest_encounter"],
    },
    {
        "target": "snapshot_date",
        "label": "Snapshot date",
        "description": "ISO observation anchor date (YYYY-MM-DD).",
        "required": False,
        "type": "date",
        "synonyms": ["snapshot_date", "extract_as_of_date", "as_of_date", "admit_date", "effective_date"],
    },
]

FEATURE_COLUMNS_NUMERIC = [
    "age",
    "previous_admissions_12m",
    "ed_visits_90d",
    "outpatient_visits_12m",
    "chronic_condition_count",
    "diabetes",
    "hypertension",
    "medication_adherence",
    "healthcare_access_barrier",
    "hba1c_last",
]

FEATURE_COLUMNS_CATEGORICAL = ["encounter_type"]
TARGET_COLUMN = "hospitalization_within_365_days"

SUPPORTED_ENCOUNTER_TYPES = {"inpatient", "emergency", "ed", "outpatient", "none"}


class MappingSuggestRequest(BaseModel):
    headers: list[str] = Field(..., min_length=1)


class MappingSuggestion(BaseModel):
    source: str
    target: str
    targetLabel: str
    description: str
    confidence: float
    required: bool
    matchMethod: Literal["exact", "synonym", "fuzzy", "unmapped"]


class MappingSuggestResponse(BaseModel):
    suggestions: list[MappingSuggestion]
    missingRequiredTargets: list[str]
    targetOptions: list[str]


class ValidateRequest(BaseModel):
    rows: list[dict[str, Any]]
    summaryOnly: bool = False
    mappings: dict[str, str] = Field(
        default_factory=dict,
        description="Map of canonical target name -> source column name.",
    )
    encounterRules: dict[str, str] = Field(default_factory=dict)


class ValidationIssueItem(BaseModel):
    rowNumber: int
    memberId: str | None = None
    field: str
    code: str
    severity: Literal["error", "warning"] = "error"
    message: str


class ValidationCheckSummary(BaseModel):
    id: str
    label: str
    passed: bool
    detail: str


class DatasetQualityMetrics(BaseModel):
    rowCount: int
    columnCount: int
    validRowCount: int
    quarantinedRowCount: int
    missingCellPct: float
    duplicateMemberIds: int
    invalidDates: int
    columnsDetected: list[str]


class ValidateResponse(BaseModel):
    allPassed: bool
    checks: list[ValidationCheckSummary]
    quality: DatasetQualityMetrics
    issues: list[ValidationIssueItem]
    validRows: list[dict[str, Any]]
    quarantinedRows: list[dict[str, Any]]


class PredictBatchRequest(BaseModel):
    rows: list[dict[str, Any]] = Field(..., min_length=1)
    highThreshold: int = Field(default=65, ge=1, le=99)
    mediumThreshold: int = Field(default=40, ge=1, le=98)


class ReasonContribution(BaseModel):
    id: str
    label: str
    direction: Literal["raises", "lowers"]
    weight: float
    detail: str


class MemberPrediction(BaseModel):
    memberId: str
    ageBand: str
    riskProbability: float
    riskScore: int
    tier: Literal["high", "medium", "lower"]
    reasons: list[ReasonContribution]
    summary: str
    visitCount90d: int
    chronicCount: int


class PredictBatchResponse(BaseModel):
    modelName: str
    modelVersion: str
    predictionHorizon: str
    thresholds: dict[str, int]
    scoredCount: int
    predictions: list[MemberPrediction]
