"""Optional Gemini enhancement layer (never the primary classifier).

The deterministic offline engine always runs first. Gemini is consulted only
for ambiguous (AMBER) cases and only when a key is configured. Every failure
mode — no key, timeout, HTTP error, malformed JSON, or a safety violation —
falls back to the offline verdict. The API key is never logged or exposed.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Optional

import httpx

from app.core.config import Settings
from app.services.scam_engine import AnalysisResult

logger = logging.getLogger(__name__)

ENGINE_MODE_OFFLINE = "offline_shield"
ENGINE_MODE_HYBRID = "hybrid_gemini_enhanced"
LLM_STATUS_KEY_NOT_SET = "key not set (offline shield active)"
LLM_STATUS_CONFIGURED = "configured"

_GEMINI_ENDPOINT = (
    "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
)

_ALLOWED_CATEGORIES = frozenset(
    {
        "digital_arrest",
        "electricity_cutoff",
        "upi_collect_qr",
        "kyc_sim_block",
        "otp_screenshare",
    }
)

_ENHANCEMENT_TIMEOUT_SECONDS = 8.0


def _build_prompt(transcript: str, base_result: AnalysisResult) -> str:
    return (
        "You are a scam-risk analyst for India. Read the transcript below and "
        "decide whether it is a confirmed scam.\n"
        f"The offline engine's current category guess is: {base_result.scam_category}.\n"
        'Respond with ONLY JSON in this exact shape: {"scam_category": one of '
        '["digital_arrest","electricity_cutoff","upi_collect_qr","kyc_sim_block",'
        '"otp_screenshare"], "risk_level": "RED" or "AMBER", "risk_score": 0-100, '
        '"reason": "short explanation"}.\n'
        "Never output GREEN. Never invent amounts, caller identities, transactions, "
        "or events. If unsure, keep the risk_level as AMBER.\n"
        f"Transcript: {transcript}"
    )


def _apply_enhancement(
    parsed: Any, base_result: AnalysisResult
) -> Optional[AnalysisResult]:
    """Validate a Gemini JSON decision and apply it only if it is safe.

    Returns ``None`` when the response is malformed or violates a safety rule,
    signalling the caller to keep the deterministic offline verdict.
    """
    if not isinstance(parsed, dict):
        return None

    category = parsed.get("scam_category")
    if category not in _ALLOWED_CATEGORIES:
        return None

    risk_level = parsed.get("risk_level")
    if risk_level not in ("RED", "AMBER"):
        # Reject GREEN and any unsupported value: never reassure on ambiguity.
        return None

    # Only a strengthening to RED is a material, safety-positive change.
    if risk_level != "RED":
        return None

    raw_score = parsed.get("risk_score")
    score = raw_score if isinstance(raw_score, (int, float)) else 80
    bounded_score = max(60, min(100, int(score)))

    return AnalysisResult(
        risk_level="RED",
        risk_score=max(base_result.risk_score, bounded_score),
        scam_category=category,
        detected_language=base_result.detected_language,
        # Evidence stays exactly what the transcript produced — never invented.
        matched_signals=base_result.matched_signals,
        extracted_amount=base_result.extracted_amount,
        needs_clarification=False,
        show_fallback_cards=base_result.show_fallback_cards,
    )


async def _call_gemini(
    transcript: str, base_result: AnalysisResult, settings: Settings
) -> Optional[AnalysisResult]:
    url = _GEMINI_ENDPOINT.format(model=settings.gemini_model)
    payload = {
        "contents": [{"parts": [{"text": _build_prompt(transcript, base_result)}]}],
        "generationConfig": {"responseMimeType": "application/json", "temperature": 0},
    }
    async with httpx.AsyncClient(timeout=_ENHANCEMENT_TIMEOUT_SECONDS) as client:
        response = await client.post(
            url, params={"key": settings.gemini_api_key}, json=payload
        )

    if response.status_code != 200:
        return None

    data = response.json()
    raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
    parsed = json.loads(raw_text)
    return _apply_enhancement(parsed, base_result)


async def maybe_enhance_with_gemini(
    transcript: str, base_result: AnalysisResult, settings: Settings
) -> tuple[AnalysisResult, str, str]:
    """Optionally strengthen an ambiguous verdict using Gemini.

    Returns ``(result, engine_mode, llm_status)``.
    """
    if not settings.has_gemini_key:
        return base_result, ENGINE_MODE_OFFLINE, LLM_STATUS_KEY_NOT_SET

    # Deterministic RED is final; never send it, never allow a downgrade.
    if base_result.risk_level != "AMBER":
        return base_result, ENGINE_MODE_OFFLINE, LLM_STATUS_CONFIGURED

    try:
        enhanced = await _call_gemini(transcript, base_result, settings)
    except Exception:  # noqa: BLE001 - any provider failure must degrade safely
        logger.warning("Gemini enhancement unavailable; using offline verdict.")
        return base_result, ENGINE_MODE_OFFLINE, LLM_STATUS_CONFIGURED

    if enhanced is None:
        return base_result, ENGINE_MODE_OFFLINE, LLM_STATUS_CONFIGURED

    return enhanced, ENGINE_MODE_HYBRID, LLM_STATUS_CONFIGURED
