"""Request/response contracts for the KavachVoice shield API.

Phase 0 shipped only :class:`HealthResponse`. Phase 1 adds the multilingual
scam-analysis, WhatsApp relief, and 1930 reporting contracts. ``HealthResponse``
is intentionally preserved unchanged so the Phase 0 health guarantee holds.
"""

from __future__ import annotations

import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

IntegrationStatus = Literal["configured", "key not set"]

# ---------------------------------------------------------------------------
# Shared literal types
# ---------------------------------------------------------------------------

LanguageCode = Literal["auto", "en-IN", "hi-IN", "bn-IN"]

ResolvedLanguage = Literal["en-IN", "hi-IN", "bn-IN"]

RiskLevel = Literal["RED", "AMBER", "GREEN"]

InputMode = Literal[
    "voice_describe",
    "speakerphone_live",
    "fallback_card",
    "demo",
]

FallbackCardType = Literal[
    "police_threat",
    "payment_link",
    "otp_kyc",
]


# ---------------------------------------------------------------------------
# Phase 0 contract (unchanged)
# ---------------------------------------------------------------------------


class HealthResponse(BaseModel):
    """Deterministic health contract for ``GET /api/health``.

    This contract intentionally exposes only coarse integration readiness and
    never leaks credential values.
    """

    status: Literal["ok"] = Field(
        description="Overall service status. Always 'ok' when the app is serving.",
    )
    service: str = Field(
        description="Human-readable service identifier.",
    )
    offline_shield_ready: bool = Field(
        description=(
            "Foundation/offline-mode readiness. Does NOT imply the future "
            "scam classifier has been implemented."
        ),
    )
    llm_deep_check: IntegrationStatus = Field(
        description="Whether the optional LLM deep-check credential is configured.",
    )
    whatsapp_auto_push: IntegrationStatus = Field(
        description=(
            "Whether the optional WhatsApp auto-dispatch credentials are both "
            "configured."
        ),
    )


# ---------------------------------------------------------------------------
# Phase 1 contracts
# ---------------------------------------------------------------------------


class AnalyzeRequest(BaseModel):
    """Input for ``POST /api/analyze``.

    Phase 1 receives already-transcribed text plus associated metadata. No
    browser audio capture is performed.
    """

    transcript: str = Field(default="", max_length=3000)
    language: LanguageCode = "auto"
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    input_mode: InputMode = "voice_describe"
    failed_attempts: int = Field(default=0, ge=0, le=10)
    fallback_card: Optional[FallbackCardType] = None
    family_name: Optional[str] = Field(default=None, max_length=60)
    family_phone: Optional[str] = Field(default=None, max_length=20)

    @field_validator("family_name")
    @classmethod
    def _clean_family_name(cls, value: Optional[str]) -> Optional[str]:
        """Trim supplied contact names; blank means "not supplied"."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("family_phone")
    @classmethod
    def _clean_family_phone(cls, value: Optional[str]) -> Optional[str]:
        """Normalize phone input to a digit-only (optionally ``+``) form.

        Junk characters are dropped rather than rejected; an unusable value is
        normalized to ``None`` so the caller transparently falls back to the
        generic WhatsApp share link.
        """
        if value is None:
            return None
        cleaned = re.sub(r"[^\d+]", "", value.strip())
        return cleaned or None

    @model_validator(mode="after")
    def _validate_mode_card_consistency(self) -> "AnalyzeRequest":
        """Keep ``fallback_card`` strictly bound to the ``fallback_card`` mode."""
        if self.input_mode == "fallback_card" and self.fallback_card is None:
            raise ValueError(
                "fallback_card must be supplied when input_mode == 'fallback_card'."
            )
        if self.input_mode != "fallback_card" and self.fallback_card is not None:
            raise ValueError(
                "fallback_card is only valid when input_mode == 'fallback_card'."
            )
        return self


class TriggerHighlight(BaseModel):
    """A single coercion/scam indicator derived from the actual transcript."""

    label: str
    matched_phrase: str
    severity: Literal["high", "medium"]


class WhatsAppReliefPayload(BaseModel):
    """Localized, ready-to-share WhatsApp relief note and share links."""

    title: str
    reassurance_line: str
    scam_type: str
    why_fake: str
    action_steps: list[str] = Field(min_length=2, max_length=2)
    formatted_message: str
    wa_self_url: str
    wa_family_url: str


class AnalyzeResponse(BaseModel):
    """Complete verdict for ``POST /api/analyze``."""

    risk_level: RiskLevel
    risk_score: int = Field(ge=0, le=100)
    scam_category: str
    scam_label: str
    detected_language: ResolvedLanguage
    headline: str
    explanation: str
    action_steps: list[str] = Field(min_length=2, max_length=2)
    spoken_reply: str
    matched_signals: list[TriggerHighlight]
    extracted_amount: Optional[str]
    needs_clarification: bool
    clarification_question: Optional[str]
    show_fallback_cards: bool
    engine_mode: str
    llm_status: str
    whatsapp_relief: WhatsAppReliefPayload


class WhatsAppSendRequest(BaseModel):
    """Input for ``POST /api/whatsapp/send``."""

    recipient_phone: Optional[str] = Field(default=None, max_length=20)
    message: str = Field(min_length=5, max_length=2000)
    recipient_role: Literal["self", "family"] = "self"

    @field_validator("recipient_phone")
    @classmethod
    def _clean_recipient_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = re.sub(r"[^\d+]", "", value.strip())
        return cleaned or None


class WhatsAppSendResponse(BaseModel):
    """Result of a WhatsApp relief dispatch attempt."""

    status: Literal["sent", "key_not_set_fallback", "provider_error_fallback"]
    detail: str
    wa_url: str


class Report1930Request(BaseModel):
    """Input for ``POST /api/report-1930``."""

    transcript: str = Field(min_length=1, max_length=3000)
    scam_category: str
    scam_label: str
    language: ResolvedLanguage = "en-IN"
    demanded_amount: Optional[str] = None
    caller_info: Optional[str] = None


class Report1930Response(BaseModel):
    """A report script the user can read to a 1930 operator.

    This response never auto-contacts the helpline or the government portal.
    """

    helpline_number: str = "1930"
    portal_url: str = "https://cybercrime.gov.in"
    incident_timestamp_ist: str
    scam_category_label: str
    demanded_amount: str
    incident_summary: str
    spoken_readback_script: str
    checklist: list[str]
