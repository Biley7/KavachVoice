"""Modular router aggregation for the KavachVoice API.

Phase 0 implements the functional health endpoint. Phase 1 adds the offline
multilingual scam analysis, WhatsApp relief dispatch, and 1930 reporting
endpoints on top of the same application wiring.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.shield import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
    Report1930Request,
    Report1930Response,
    WhatsAppSendRequest,
    WhatsAppSendResponse,
)
from app.services.llm_optional import maybe_enhance_with_gemini
from app.services.relief_builder import (
    build_1930_report,
    build_verdict_copy,
    build_whatsapp_relief,
)
from app.services.scam_engine import analyze_transcript
from app.services.whatsapp_optional import dispatch_whatsapp_relief

router = APIRouter(prefix="/api")


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Service health and integration readiness",
    tags=["system"],
)
def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return a deterministic health payload with no external dependencies."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        offline_shield_ready=settings.offline_shield_ready,
        llm_deep_check="configured" if settings.llm_deep_check_enabled else "key not set",
        whatsapp_auto_push=(
            "configured" if settings.whatsapp_auto_push_enabled else "key not set"
        ),
    )


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    summary="Classify a transcript and build a localized relief verdict",
    tags=["shield"],
)
async def analyze(
    payload: AnalyzeRequest,
    settings: Settings = Depends(get_settings),
) -> AnalyzeResponse:
    """Run the offline engine, optionally enhance, then compose localized copy.

    This endpoint is fully functional with no external credentials.
    """
    base_result = analyze_transcript(payload)
    result, engine_mode, llm_status = await maybe_enhance_with_gemini(
        payload.transcript, base_result, settings
    )

    copy = build_verdict_copy(
        result.scam_category,
        result.risk_level,
        result.detected_language,
        result.extracted_amount,
    )

    relief = build_whatsapp_relief(
        scam_category=result.scam_category,
        scam_label=copy["scam_label"],
        risk_level=result.risk_level,
        lang=result.detected_language,
        explanation=copy["explanation"],
        action_steps=copy["action_steps"],
        family_name=payload.family_name,
        family_phone=payload.family_phone,
    )

    return AnalyzeResponse(
        risk_level=result.risk_level,
        risk_score=result.risk_score,
        scam_category=result.scam_category,
        scam_label=copy["scam_label"],
        detected_language=result.detected_language,
        headline=copy["headline"],
        explanation=copy["explanation"],
        action_steps=copy["action_steps"],
        spoken_reply=copy["spoken_reply"],
        matched_signals=result.matched_signals,
        extracted_amount=result.extracted_amount,
        needs_clarification=result.needs_clarification,
        clarification_question=(
            copy["clarification_question"] if result.needs_clarification else None
        ),
        show_fallback_cards=result.show_fallback_cards,
        engine_mode=engine_mode,
        llm_status=llm_status,
        whatsapp_relief=relief,
    )


@router.post(
    "/whatsapp/send",
    response_model=WhatsAppSendResponse,
    summary="Send or fall back to a 1-tap WhatsApp relief link",
    tags=["shield"],
)
async def whatsapp_send(
    payload: WhatsAppSendRequest,
    settings: Settings = Depends(get_settings),
) -> WhatsAppSendResponse:
    """Dispatch via WhatsApp Cloud API when configured, else return a share link."""
    return await dispatch_whatsapp_relief(payload, settings)


@router.post(
    "/report-1930",
    response_model=Report1930Response,
    summary="Build a read-aloud 1930 cyber-crime reporting script",
    tags=["shield"],
)
def report_1930(payload: Report1930Request) -> Report1930Response:
    """Generate a reporting script. This does NOT contact the 1930 helpline."""
    return build_1930_report(payload)
