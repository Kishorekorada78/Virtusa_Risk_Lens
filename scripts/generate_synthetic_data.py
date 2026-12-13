"""Generate reproducible synthetic cohorts for RiskLens Week 1 MVP.

SYNTHETIC DATA NOTICE:
All records produced by this script are 100% synthetic and generated from
probabilistic rules for software-engineering demonstration only. They do not
represent real patients, clinical claims, or clinically validated risk factors.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
SYNTHETIC_DIR = ROOT / "data" / "synthetic"
DEMO_DIR = ROOT / "data" / "demo"


def _sigmoid(x: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-x))


def _generate_cohort(
    rng: np.random.Generator,
    n: int,
    id_prefix: str,
    start_index: int = 1,
    include_target: bool = True,
) -> pd.DataFrame:
    ids = [f"{id_prefix}{i:04d}" for i in range(start_index, start_index + n)]

    age = np.clip(rng.normal(loc=63.0, scale=14.0, size=n).round(), 18, 92).astype(int)
    diabetes = rng.binomial(1, _sigmoid(-1.6 + 0.02 * (age - 50)), size=n)
    hypertension = rng.binomial(1, _sigmoid(-0.8 + 0.03 * (age - 45)), size=n)

    base_chronic = rng.poisson(lam=1.1 + 0.025 * np.maximum(0, age - 40), size=n)
    chronic_condition_count = np.clip(base_chronic + diabetes + hypertension, 0, 8).astype(int)

    previous_admissions_12m = np.clip(
        rng.poisson(lam=0.14 + 0.09 * chronic_condition_count, size=n), 0, 5
    ).astype(int)
    ed_visits_90d = np.clip(
        rng.poisson(lam=0.22 + 0.25 * previous_admissions_12m + 0.08 * chronic_condition_count, size=n),
        0,
        6,
    ).astype(int)
    outpatient_visits_12m = np.clip(
        rng.poisson(lam=1.8 + 0.35 * chronic_condition_count, size=n), 0, 16
    ).astype(int)

    healthcare_access_barrier = rng.binomial(
        1, _sigmoid(-1.8 + 0.2 * (ed_visits_90d > 1) - 0.12 * outpatient_visits_12m), size=n
    )
    medication_adherence = np.round(
        np.clip(
            rng.beta(a=5.0, b=2.0, size=n)
            - 0.14 * healthcare_access_barrier
            - 0.03 * np.maximum(0, chronic_condition_count - 3),
            0.15,
            1.0,
        ),
        2,
    )
    hba1c_last = np.round(
        np.clip(
            rng.normal(loc=5.7 + 1.8 * diabetes - 0.35 * (medication_adherence - 0.7), scale=0.7, size=n),
            4.8,
            12.5,
        ),
        1,
    )

    encounter_choices = np.where(
        previous_admissions_12m > 0,
        "inpatient",
        np.where(
            ed_visits_90d > 0,
            "emergency",
            np.where(outpatient_visits_12m > 0, "outpatient", "none"),
        ),
    )

    day_offsets = rng.integers(0, 30, size=n)
    snapshot_dates = [(pd.Timestamp("2026-11-01") + pd.Timedelta(days=int(d))).strftime("%Y-%m-%d") for d in day_offsets]

    df = pd.DataFrame(
        {
            "member_id": ids,
            "age": age,
            "previous_admissions_12m": previous_admissions_12m,
            "ed_visits_90d": ed_visits_90d,
            "outpatient_visits_12m": outpatient_visits_12m,
            "chronic_condition_count": chronic_condition_count,
            "diabetes": diabetes,
            "hypertension": hypertension,
            "medication_adherence": medication_adherence,
            "healthcare_access_barrier": healthcare_access_barrier,
            "hba1c_last": hba1c_last,
            "encounter_type": encounter_choices,
            "snapshot_date": snapshot_dates,
        }
    )

    if include_target:
        # Probabilistic synthetic log-odds using pre-snapshot features + noise (non-clinical demo).
        noise = rng.normal(0.0, 0.35, size=n)
        logit = (
            -3.15
            + 0.032 * (age - 55)
            + 0.78 * previous_admissions_12m
            + 0.56 * ed_visits_90d
            - 0.11 * np.minimum(outpatient_visits_12m, 6)
            + 0.24 * chronic_condition_count
            + 0.35 * diabetes
            + 0.22 * hypertension
            - 1.35 * (medication_adherence - 0.75)
            + 0.52 * healthcare_access_barrier
            + 0.16 * np.maximum(0.0, hba1c_last - 6.5)
            + noise
        )
        prob = _sigmoid(logit)
        df["hospitalization_within_365_days"] = rng.binomial(1, prob, size=n)

    return df


def _to_customer_b_schema(df: pd.DataFrame) -> pd.DataFrame:
    """Rename columns and convert adherence to percentage to test synonym + RapidFuzz mapping."""
    renamed = df.rename(
        columns={
            "member_id": "subscriber_id",
            "age": "member_age_years",
            "previous_admissions_12m": "prior_ip_admits_12m",
            "ed_visits_90d": "er_visits_90d",
            "outpatient_visits_12m": "pcp_ambulatory_visits_12m",
            "chronic_condition_count": "chronic_dx_cnt",
            "diabetes": "has_diabetes_flag",
            "hypertension": "has_htn_flag",
            "medication_adherence": "med_adherence_ratio",
            "healthcare_access_barrier": "transport_access_barrier",
            "hba1c_last": "latest_a1c_pct",
            "encounter_type": "enc_category",
            "snapshot_date": "extract_as_of_date",
        }
    )
    return renamed


def _build_invalid_dataset(base_df: pd.DataFrame) -> pd.DataFrame:
    """Create deliberately invalid rows covering missing IDs, duplicates, bad types, units, categories, dates."""
    sample = base_df.head(18).copy().astype(object)
    # Row 0: missing member_id
    sample.loc[0, "member_id"] = ""
    # Row 1 & 2: duplicate member_id
    sample.loc[2, "member_id"] = sample.loc[1, "member_id"]
    # Row 3: negative age
    sample.loc[3, "age"] = -4
    # Row 4: impossible age
    sample.loc[4, "age"] = 172
    # Row 5: non-numeric ed_visits_90d
    sample.loc[5, "ed_visits_90d"] = "two"
    # Row 6: incompatible unit / out-of-range medication_adherence (> 1.0)
    sample.loc[6, "medication_adherence"] = 85.0
    # Row 7: unsupported encounter_type category
    sample.loc[7, "encounter_type"] = "teleport_clinic"
    # Row 8: invalid snapshot_date
    sample.loc[8, "snapshot_date"] = "2026-99-99"
    # Row 9: non-binary diabetes flag
    sample.loc[9, "diabetes"] = "unknown"
    # Row 10: negative previous_admissions_12m
    sample.loc[10, "previous_admissions_12m"] = -2
    return sample


def main() -> None:
    SYNTHETIC_DIR.mkdir(parents=True, exist_ok=True)
    DEMO_DIR.mkdir(parents=True, exist_ok=True)

    train_rng = np.random.default_rng(42)
    demo_a_rng = np.random.default_rng(101)
    demo_b_rng = np.random.default_rng(202)
    invalid_rng = np.random.default_rng(303)

    training_df = _generate_cohort(train_rng, n=5000, id_prefix="MBR-T", include_target=True)
    customer_a_df = _generate_cohort(demo_a_rng, n=500, id_prefix="MBR-A", include_target=False)
    customer_b_df = _to_customer_b_schema(
        _generate_cohort(demo_b_rng, n=500, id_prefix="MBR-B", include_target=False)
    )
    invalid_df = _build_invalid_dataset(
        _generate_cohort(invalid_rng, n=18, id_prefix="MBR-ERR", include_target=False)
    )

    training_path = SYNTHETIC_DIR / "synthetic_training.csv"
    customer_a_path = DEMO_DIR / "customer_a.csv"
    customer_b_path = DEMO_DIR / "customer_b.csv"
    invalid_path = DEMO_DIR / "customer_invalid.csv"

    training_df.to_csv(training_path, index=False)
    customer_a_df.to_csv(customer_a_path, index=False)
    customer_b_df.to_csv(customer_b_path, index=False)
    invalid_df.to_csv(invalid_path, index=False)

    event_rate = training_df["hospitalization_within_365_days"].mean()
    print(f"Generated {training_path}: {len(training_df)} rows (synthetic event rate={event_rate:.3f})")
    print(f"Generated {customer_a_path}: {len(customer_a_df)} rows")
    print(f"Generated {customer_b_path}: {len(customer_b_df)} rows (alternate column names)")
    print(f"Generated {invalid_path}: {len(invalid_df)} rows (deliberately invalid)")


if __name__ == "__main__":
    main()
