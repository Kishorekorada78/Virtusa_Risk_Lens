from __future__ import annotations

from datetime import datetime
from typing import Any

from app.schema import (
    CANONICAL_FIELDS,
    DatasetQualityMetrics,
    SUPPORTED_ENCOUNTER_TYPES,
    ValidateResponse,
    ValidationCheckSummary,
    ValidationIssueItem,
)

SPEC_BY_TARGET = {spec["target"]: spec for spec in CANONICAL_FIELDS}


def _is_empty(val: Any) -> bool:
    return val is None or (isinstance(val, str) and val.strip() == "")


def _parse_int(val: Any) -> int | None:
    if isinstance(val, bool):
        return None
    if isinstance(val, int):
        return val
    if isinstance(val, float):
        return int(val) if val.is_integer() else None
    s = str(val).strip()
    if not s:
        return None
    try:
        f = float(s)
        if f.is_integer():
            return int(f)
    except ValueError:
        return None
    return None


def _parse_float(val: Any) -> float | None:
    if isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def _parse_binary(val: Any) -> int | None:
    if isinstance(val, bool):
        return 1 if val else 0
    iv = _parse_int(val)
    if iv in (0, 1):
        return iv
    s = str(val).strip().lower()
    if s in {"true", "yes", "y"}:
        return 1
    if s in {"false", "no", "n"}:
        return 0
    return None


def _normalize_encounter(raw: Any, rules: dict[str, str]) -> str | None:
    if _is_empty(raw):
        return "none"
    val = str(raw).strip()
    mapped = rules.get(val, rules.get(val.lower(), val))
    low = mapped.strip().lower()
    if low == "ed":
        return "emergency"
    if low in SUPPORTED_ENCOUNTER_TYPES:
        return low
    return None


def validate_rows(
    rows: list[dict[str, Any]],
    mappings: dict[str, str],
    encounter_rules: dict[str, str] | None = None,
    summary_only: bool = False,
) -> ValidateResponse:
    """Validate mapped dataset rows, checking required values, types, ranges, units, categories, and duplicates."""
    rules = encounter_rules or {}
    issues: list[ValidationIssueItem] = []
    valid_rows: list[dict[str, Any]] = []
    quarantined_rows: list[dict[str, Any]] = []
    valid_count = 0
    quarantined_count = 0

    detected_columns = list(rows[0].keys()) if rows else []

    # Build target -> source column resolver (defaults to target name when present)
    def col_for(target: str) -> str:
        return mappings.get(target) or target

    missing_required_cols = [
        spec["target"]
        for spec in CANONICAL_FIELDS
        if spec["required"] and (not rows or col_for(spec["target"]) not in rows[0])
    ]

    seen_ids: set[str] = set()
    duplicate_ids = 0
    invalid_dates = 0
    total_cells = 0
    missing_cells = 0

    for idx, raw_row in enumerate(rows, start=1):
        row_issues: list[ValidationIssueItem] = []
        canonical: dict[str, Any] = {}

        for col_name in detected_columns:
            total_cells += 1
            if _is_empty(raw_row.get(col_name)):
                missing_cells += 1

        id_col = col_for("member_id")
        raw_id = raw_row.get(id_col)
        member_id = None if _is_empty(raw_id) else str(raw_id).strip()
        if not member_id:
            row_issues.append(
                ValidationIssueItem(
                    rowNumber=idx,
                    memberId=None,
                    field="member_id",
                    code="MISSING_MEMBER_ID",
                    message="member_id is required and cannot be empty.",
                )
            )
        else:
            if member_id in seen_ids:
                duplicate_ids += 1
                row_issues.append(
                    ValidationIssueItem(
                        rowNumber=idx,
                        memberId=member_id,
                        field="member_id",
                        code="DUPLICATE_MEMBER_ID",
                        message=f"Duplicate member_id '{member_id}' detected.",
                    )
                )
            seen_ids.add(member_id)
            canonical["member_id"] = member_id

        for spec in CANONICAL_FIELDS:
            target = spec["target"]
            if target == "member_id":
                continue
            src_col = col_for(target)
            raw_val = raw_row.get(src_col)
            required = bool(spec["required"])

            if _is_empty(raw_val):
                if required:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="MISSING_REQUIRED",
                            message=f"Required field '{target}' (source '{src_col}') is empty.",
                        )
                    )
                else:
                    canonical[target] = "none" if target == "encounter_type" else None
                continue

            ftype = spec["type"]
            if ftype == "int":
                parsed = _parse_int(raw_val)
                if parsed is None:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="INVALID_INTEGER",
                            message=f"Expected integer for '{target}', got '{raw_val}'.",
                        )
                    )
                elif parsed < spec["min"] or parsed > spec["max"]:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="OUT_OF_RANGE",
                            message=f"'{target}' value {parsed} outside allowed range [{spec['min']}, {spec['max']}].",
                        )
                    )
                else:
                    canonical[target] = parsed
            elif ftype == "float":
                parsed_f = _parse_float(raw_val)
                if parsed_f is None:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="INVALID_NUMBER",
                            message=f"Expected numeric value for '{target}', got '{raw_val}'.",
                        )
                    )
                elif parsed_f < spec["min"] or parsed_f > spec["max"]:
                    hint = (
                        " (expected 0–1 ratio, not percentage)"
                        if target == "medication_adherence" and parsed_f > 1.0
                        else ""
                    )
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="INCOMPATIBLE_UNIT_OR_RANGE" if hint else "OUT_OF_RANGE",
                            message=f"'{target}' value {parsed_f} outside [{spec['min']}, {spec['max']}]{hint}.",
                        )
                    )
                else:
                    canonical[target] = parsed_f
            elif ftype == "binary":
                parsed_b = _parse_binary(raw_val)
                if parsed_b is None:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="INVALID_BINARY",
                            message=f"Expected 0/1 indicator for '{target}', got '{raw_val}'.",
                        )
                    )
                else:
                    canonical[target] = parsed_b
            elif ftype == "category":
                enc = _normalize_encounter(raw_val, rules)
                if enc is None:
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="UNSUPPORTED_CATEGORY",
                            message=f"Unsupported encounter_type '{raw_val}'.",
                        )
                    )
                else:
                    canonical[target] = enc
            elif ftype == "date":
                s_date = str(raw_val).strip()
                try:
                    datetime.strptime(s_date[:10], "%Y-%m-%d")
                    canonical[target] = s_date[:10]
                except ValueError:
                    invalid_dates += 1
                    row_issues.append(
                        ValidationIssueItem(
                            rowNumber=idx,
                            memberId=member_id,
                            field=target,
                            code="INVALID_DATE",
                            message=f"Invalid ISO date '{raw_val}' for '{target}'.",
                        )
                    )

        if row_issues:
            issues.extend(row_issues)
            quarantined_count += 1
            if not summary_only:
                quarantined_rows.append(
                    {"rowNumber": idx, "memberId": member_id,
                     "reasons": [it.message for it in row_issues], "raw": raw_row}
                )
        else:
            valid_count += 1
            if not summary_only:
                valid_rows.append(canonical)

    missing_pct = round((missing_cells / total_cells) * 100.0, 2) if total_cells > 0 else 0.0
    quality = DatasetQualityMetrics(
        rowCount=len(rows),
        columnCount=len(detected_columns),
        validRowCount=valid_count,
        quarantinedRowCount=quarantined_count,
        missingCellPct=missing_pct,
        duplicateMemberIds=duplicate_ids,
        invalidDates=invalid_dates,
        columnsDetected=detected_columns,
    )

    checks = [
        ValidationCheckSummary(
            id="chk-rows",
            label="Non-empty dataset parsed",
            passed=len(rows) > 0,
            detail=f"{len(rows):,} rows evaluated ({valid_count:,} valid, {quarantined_count:,} quarantined).",
        ),
        ValidationCheckSummary(
            id="chk-required-cols",
            label="Required mapped columns present",
            passed=len(missing_required_cols) == 0,
            detail=(
                "All required columns present."
                if not missing_required_cols
                else f"Missing required columns: {', '.join(missing_required_cols)}"
            ),
        ),
        ValidationCheckSummary(
            id="chk-dupes",
            label="Unique member identifiers",
            passed=duplicate_ids == 0,
            detail="No duplicate member_id values." if duplicate_ids == 0 else f"{duplicate_ids} duplicate member_id row(s) quarantined.",
        ),
        ValidationCheckSummary(
            id="chk-types-units",
            label="Numeric types, units & categories",
            passed=quarantined_count == 0,
            detail=(
                "All rows passed type, range, and category rules."
                if quarantined_count == 0
                else f"{quarantined_count} row(s) failed validation and were quarantined."
            ),
        ),
        ValidationCheckSummary(
            id="chk-dates",
            label="Snapshot dates parse cleanly",
            passed=invalid_dates == 0,
            detail="All snapshot dates valid." if invalid_dates == 0 else f"{invalid_dates} invalid date value(s) detected.",
        ),
    ]

    all_passed = len(rows) > 0 and len(missing_required_cols) == 0 and quarantined_count == 0

    return ValidateResponse(
        allPassed=all_passed,
        checks=checks,
        quality=quality,
        issues=issues,
        validRows=valid_rows,
        quarantinedRows=quarantined_rows,
    )
