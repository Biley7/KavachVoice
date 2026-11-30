"""Focused tests for the optional Gemini and WhatsApp Cloud integrations.

Both integrations must degrade to a deterministic offline result. Network
access is fully mocked, so these tests never reach a provider and never need
credentials. They prove the four required behaviours:

- zero-key paths make no network call at all;
- configured paths dispatch correctly;
- malformed, unsafe, or failing provider responses never change the safety
  outcome to something weaker;
- secrets are never logged or echoed back.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any, Callable

import httpx
import pytest

from app.core.config import Settings
from app.schemas.shield import AnalyzeRequest, WhatsAppSendRequest
from app.services.llm_optional import (
    ENGINE_MODE_HYBRID,
    ENGINE_MODE_OFFLINE,
    LLM_STATUS_CONFIGURED,
    LLM_STATUS_KEY_NOT_SET,
    maybe_enhance_with_gemini,
)
from app.services.scam_engine import analyze_transcript
from app.services.whatsapp_optional import dispatch_whatsapp_relief

AMBIGUOUS_TRANSCRIPT = (
    "Please do this immediately, it is very urgent and right now."
)

DIGITAL_ARREST_HINGLISH = (
    "Sir bol rahe hain CBI se call hai, mera Aadhaar money laundering mein use "
    "hua hai, mujhe digital arrest karenge. Abhi safe account mein 50000 rupaye "
    "transfer karo aur call mat katna."
)


class _FakeResponse:
    """Minimal stand-in for ``httpx.Response``."""

    def __init__(
        self, status_code: int, payload: Any = None, text: str = ""
    ) -> None:
        self.status_code = status_code
        self._payload = payload
        self.text = text

    def json(self) -> Any:
        return self._payload


HandlerResult = Any  # _FakeResponse | Exception


def install_fake_httpx(
    monkeypatch: pytest.MonkeyPatch,
    handler: Callable[..., HandlerResult],
) -> list[dict[str, Any]]:
    """Replace ``httpx.AsyncClient`` with a recorder that never hits the network."""
    calls: list[dict[str, Any]] = []

    class FakeAsyncClient:
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            self._args = args
            self._kwargs = kwargs

        async def __aenter__(self) -> "FakeAsyncClient":
            return self

        async def __aexit__(self, *exc_info: Any) -> bool:
            return False

        async def post(self, url: str, **kwargs: Any) -> _FakeResponse:
            calls.append({"url": url, "kwargs": kwargs})
            outcome = handler(url, **kwargs)
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)
    return calls


# ---------------------------------------------------------------------------
# 15. Gemini — zero key
# ---------------------------------------------------------------------------


def test_gemini_zero_key_uses_offline_shield() -> None:
    settings = Settings(gemini_api_key="")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    assert base.risk_level == "AMBER"

    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result is base
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_KEY_NOT_SET


def test_gemini_zero_key_makes_no_network_call(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(200, {}))
    settings = Settings(gemini_api_key="")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    asyncio.run(maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings))
    assert calls == []


def test_gemini_model_is_configurable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    assert Settings().gemini_model == "gemini-3.5-flash-lite"

    monkeypatch.setenv("GEMINI_MODEL", "gemini-custom-test")
    assert Settings().gemini_model == "gemini-custom-test"


# ---------------------------------------------------------------------------
# 16. Gemini — configured
# ---------------------------------------------------------------------------


def test_gemini_configured_strengthens_amber_to_red(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    assert base.risk_level == "AMBER"

    decision = json.dumps(
        {
            "scam_category": "digital_arrest",
            "risk_level": "RED",
            "risk_score": 88,
            "reason": "police impersonation pressure",
        }
    )

    def handler(url: str, **kwargs: Any) -> _FakeResponse:
        assert kwargs["params"]["key"] == "test-gemini-key"
        assert "gemini-3.5-flash-lite" in url
        return _FakeResponse(
            200,
            {"candidates": [{"content": {"parts": [{"text": decision}]}}]},
        )

    install_fake_httpx(monkeypatch, handler)
    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "digital_arrest"
    assert result.risk_score >= 60
    assert mode == ENGINE_MODE_HYBRID
    assert status == LLM_STATUS_CONFIGURED


def test_gemini_never_consulted_for_deterministic_red(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = install_fake_httpx(
        monkeypatch, lambda *a, **k: _FakeResponse(200, {})
    )
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=DIGITAL_ARREST_HINGLISH, confidence=0.95)
    )
    assert base.risk_level == "RED"

    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(DIGITAL_ARREST_HINGLISH, base, settings)
    )
    assert result is base
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_CONFIGURED
    assert calls == []


def test_gemini_green_decision_is_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    decision = json.dumps(
        {
            "scam_category": "digital_arrest",
            "risk_level": "GREEN",
            "risk_score": 5,
            "reason": "looks fine",
        }
    )

    install_fake_httpx(
        monkeypatch,
        lambda *a, **k: _FakeResponse(
            200, {"candidates": [{"content": {"parts": [{"text": decision}]}}]}
        ),
    )
    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result.risk_level == "AMBER"
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_CONFIGURED


def test_gemini_safety_never_invents_evidence(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    decision = json.dumps(
        {
            "scam_category": "digital_arrest",
            "risk_level": "RED",
            "risk_score": 95,
            "reason": "invented",
            "extracted_amount": "₹9,99,999",
        }
    )

    install_fake_httpx(
        monkeypatch,
        lambda *a, **k: _FakeResponse(
            200, {"candidates": [{"content": {"parts": [{"text": decision}]}}]}
        ),
    )
    result, _, _ = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    # Fabricated amount from the model must never be adopted.
    assert result.extracted_amount == base.extracted_amount


def test_gemini_provider_error_falls_back_to_offline(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(500, {}))

    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result is base
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_CONFIGURED


def test_gemini_malformed_json_falls_back_to_offline(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    install_fake_httpx(
        monkeypatch,
        lambda *a, **k: _FakeResponse(
            200, {"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}
        ),
    )
    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result is base
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_CONFIGURED


def test_gemini_timeout_falls_back_to_offline(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = Settings(gemini_api_key="test-gemini-key")
    base = analyze_transcript(
        AnalyzeRequest(transcript=AMBIGUOUS_TRANSCRIPT, confidence=0.95)
    )
    install_fake_httpx(
        monkeypatch, lambda *a, **k: httpx.TimeoutException("timed out")
    )
    result, mode, status = asyncio.run(
        maybe_enhance_with_gemini(AMBIGUOUS_TRANSCRIPT, base, settings)
    )
    assert result is base
    assert mode == ENGINE_MODE_OFFLINE
    assert status == LLM_STATUS_CONFIGURED


# ---------------------------------------------------------------------------
# 14. WhatsApp Cloud dispatch
# ---------------------------------------------------------------------------


def test_whatsapp_zero_key_returns_fallback_without_network(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(200))
    settings = Settings(whatsapp_api_token="", whatsapp_phone_id="")
    req = WhatsAppSendRequest(
        recipient_phone="9876543210", message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "key_not_set_fallback"
    assert result.wa_url.startswith("https://wa.me/919876543210?text=")
    assert calls == []


def test_whatsapp_configured_dispatch_succeeds(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    token = "super-secret-wa-token"

    def handler(url: str, **kwargs: Any) -> _FakeResponse:
        assert kwargs["headers"]["Authorization"] == f"Bearer {token}"
        assert "v21.0" in url
        assert kwargs["json"]["to"] == "919876543210"
        return _FakeResponse(200, {"messages": [{"id": "wamid.TEST"}]})

    install_fake_httpx(monkeypatch, handler)
    settings = Settings(whatsapp_api_token=token, whatsapp_phone_id="1234567890")
    req = WhatsAppSendRequest(
        recipient_phone="9876543210", message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "sent"
    assert result.wa_url.startswith("https://wa.me/919876543210?text=")


def test_whatsapp_configured_provider_error_falls_back(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(503, {}))
    settings = Settings(
        whatsapp_api_token="configured-token", whatsapp_phone_id="1234567890"
    )
    req = WhatsAppSendRequest(
        recipient_phone="9876543210", message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "provider_error_fallback"
    assert result.wa_url.startswith("https://wa.me/919876543210?text=")


def test_whatsapp_configured_timeout_falls_back(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    install_fake_httpx(
        monkeypatch, lambda *a, **k: httpx.TimeoutException("timed out")
    )
    settings = Settings(
        whatsapp_api_token="configured-token", whatsapp_phone_id="1234567890"
    )
    req = WhatsAppSendRequest(
        recipient_phone="9876543210", message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "provider_error_fallback"


def test_whatsapp_configured_missing_recipient_uses_generic_link(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(200))
    settings = Settings(
        whatsapp_api_token="configured-token", whatsapp_phone_id="1234567890"
    )
    req = WhatsAppSendRequest(
        recipient_phone=None, message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "key_not_set_fallback"
    assert result.wa_url.startswith("https://wa.me/?text=")
    assert calls == []


def test_whatsapp_configured_invalid_recipient_uses_generic_link(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = install_fake_httpx(monkeypatch, lambda *a, **k: _FakeResponse(200))
    settings = Settings(
        whatsapp_api_token="configured-token", whatsapp_phone_id="1234567890"
    )
    req = WhatsAppSendRequest(
        recipient_phone="12345", message="KavachVoice relief note for you."
    )

    result = asyncio.run(dispatch_whatsapp_relief(req, settings))
    assert result.status == "key_not_set_fallback"
    assert result.wa_url.startswith("https://wa.me/?text=")
    assert calls == []


def test_whatsapp_token_never_appears_in_logs_or_response(
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    token = "leak-canary-token-value"
    install_fake_httpx(
        monkeypatch, lambda *a, **k: httpx.TimeoutException("timed out")
    )
    settings = Settings(whatsapp_api_token=token, whatsapp_phone_id="1234567890")
    req = WhatsAppSendRequest(
        recipient_phone="9876543210", message="KavachVoice relief note for you."
    )

    with caplog.at_level("DEBUG"):
        result = asyncio.run(dispatch_whatsapp_relief(req, settings))

    assert token not in caplog.text
    assert token not in result.model_dump_json()
