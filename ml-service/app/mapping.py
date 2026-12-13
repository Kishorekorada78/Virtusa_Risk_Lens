from __future__ import annotations

import re
from rapidfuzz import fuzz, process
from app.schema import CANONICAL_FIELDS, MappingSuggestResponse, MappingSuggestion


def _normalize(col: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", col.strip().lower()).strip("_")


def suggest_mappings(headers: list[str]) -> MappingSuggestResponse:
    """Match source CSV headers to canonical RiskLens targets via exact -> synonym -> RapidFuzz."""
    synonym_lookup: dict[str, dict] = {}
    all_synonyms: list[str] = []
    for spec in CANONICAL_FIELDS:
        for syn in spec["synonyms"]:
            norm = _normalize(syn)
            synonym_lookup[norm] = spec
            all_synonyms.append(norm)

    suggestions: list[MappingSuggestion] = []
    matched_targets: set[str] = set()

    for raw_header in headers:
        norm = _normalize(raw_header)
        spec: dict | None = None
        confidence = 0.0
        method: str = "unmapped"

        # 1. Exact canonical match
        for candidate in CANONICAL_FIELDS:
            if norm == candidate["target"]:
                spec = candidate
                confidence = 0.99
                method = "exact"
                break

        # 2. Synonym dictionary match
        if spec is None and norm in synonym_lookup:
            spec = synonym_lookup[norm]
            confidence = 0.94
            method = "synonym"

        # 3. RapidFuzz similarity fallback
        if spec is None and all_synonyms:
            best = process.extractOne(norm, all_synonyms, scorer=fuzz.token_sort_ratio)
            if best is not None:
                matched_syn, score, _ = best
                if score >= 62:
                    spec = synonym_lookup[matched_syn]
                    confidence = round(min(0.89, max(0.55, score / 100.0)), 2)
                    method = "fuzzy"

        if spec is not None:
            matched_targets.add(spec["target"])
            suggestions.append(
                MappingSuggestion(
                    source=raw_header,
                    target=spec["target"],
                    targetLabel=spec["label"],
                    description=spec["description"],
                    confidence=confidence,
                    required=bool(spec["required"]),
                    matchMethod=method,  # type: ignore[arg-type]
                )
            )
        else:
            suggestions.append(
                MappingSuggestion(
                    source=raw_header,
                    target="unmapped",
                    targetLabel="Unmapped (ignore)",
                    description="Column not mapped to a model input.",
                    confidence=0.0,
                    required=False,
                    matchMethod="unmapped",
                )
            )

    missing_required = [
        spec["target"]
        for spec in CANONICAL_FIELDS
        if spec["required"] and spec["target"] not in matched_targets
    ]
    target_options = [spec["target"] for spec in CANONICAL_FIELDS] + ["unmapped"]

    return MappingSuggestResponse(
        suggestions=suggestions,
        missingRequiredTargets=missing_required,
        targetOptions=target_options,
    )
