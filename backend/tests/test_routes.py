"""Endpoint tests for the Phase 1 shield API.

Covers ``POST /api/analyze``, ``POST /api/whatsapp/send`` and
``POST /api/report-1930`` plus a regression guard proving that the frozen
Phase 0 ``GET /api/health`` contract is untouched. Every test runs with no
credentials, so the API is exercised exactly as it would be on a zero-key
boot.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app

OPTIONAL_CREDENTIAL_ENV_VARS = (
    "GEMINI_API_KEY",
    "WHATSAPP_API_TOKEN",
    "WHATSAPP_PHONE_ID",
)

EXPECTED_HEALTH_CONTRACT = {
    "status": "ok",
    "service": "KavachVoice API",
    "offline_shield_ready": True,
    "llm_deep_check": "key not set",
    "whatsapp_auto_push": "key not set",
}

DIGITAL_ARREST_PAYLOAD = {
    "transcript": (
        "Sir bol rahe hain CBI se call hai, mera Aadhaar money laundering mein use "
        "hua hai, mujhe digital arrest karenge. Abhi safe account mein 50000 rupaye "
        "transfer karo aur call mat katna."
    ),
    "language": "auto",
    "confidence": 0.95,
    "input_mode": "demo",
}


@pytest.fixture(autouse=True)
def clear_optional_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    """Guarantee a zero-key environment for every test."""
    for var in OPTIONAL_CREDENTIAL_ENV_VARS:
        monkeypatch.delenv(var, raising=False)
    get_settings.cache_clear()


@pytest.fixture(autouse=True)
def reset_settings_cache() -> None:
    get_settings.cache_clear()
    yield
    app.dependency_overrides.clear()
    get_settings.cache_clear()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


# ---------------------------------------------------------------------------
# 13. POST /api/analyze — happy path contract
# ---------------------------------------------------------------------------


def test_analyze_returns_full_contract(client: TestClient) -> None:
    response = client.post("/api/analyze", json=DIGITAL_ARREST_PAYLOAD)
    assert response.status_code == 200
    body = response.json()

    assert body["risk_level"] == "RED"
    assert body["scam_category"] == "digital_arrest"
    assert body["detected_language"] == "hi-IN"
    assert body["extracted_amount"] == "₹50,000"
    assert body["needs_clarification"] is False
    assert body["clarification_question"] is None
    assert body["show_fallback_cards"] is False

    # Zero-key boot: deterministic engine only.
    assert body["engine_mode"] == "offline_shield"
    assert body["llm_status"] == "key not set (offline shield active)"

    # Exactly two localized action steps (contract: min_length == max_length == 2).
    assert len(body["action_steps"]) == 2
    assert body["scam_label"]
    assert body["headline"]
    assert body["explanation"]
    assert body["spoken_reply"]

    relief = body["whatsapp_relief"]
    assert len(relief["action_steps"]) == 2
    assert relief["scam_type"] == body["scam_label"]
    assert relief["formatted_message"]
    assert relief["wa_self_url"].startswith("https://wa.me/?text=")
    assert relief["wa_family_url"].startswith("https://wa.me/?text=")


def test_analyze_amber_supplies_clarification_question(client: TestClient) -> None:
    response = client.post(
        "/api/analyze",
        json={
            "transcript": "Please do this immediately, it is very urgent and right now.",
            "confidence": 0.95,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] == "AMBER"
    assert body["scam_category"] == "suspicious_pressure"
    assert body["needs_clarification"] is True
    assert body["clarification_question"]


def test_analyze_benign_is_green_without_clarification(client: TestClient) -> None:
    response = client.post(
        "/api/analyze",
        json={
            "transcript": "My clinic confirmed my dentist appointment at 5 PM tomorrow",
            "confidence": 0.95,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] == "GREEN"
    assert body["scam_category"] == "likely_safe"
    assert body["clarification_question"] is None


def test_analyze_family_contact_builds_wa_family_url(client: TestClient) -> None:
    response = client.post(
        "/api/analyze",
        json={
            **DIGITAL_ARREST_PAYLOAD,
            "family_name": "Anita",
            "family_phone": "+91 98765 43210",
        },
    )
    assert response.status_code == 200
    relief = response.json()["whatsapp_relief"]
    assert relief["wa_family_url"].startswith("https://wa.me/919876543210?text=")


def test_analyze_unusable_family_phone_falls_back_to_generic_url(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/analyze",
        json={**DIGITAL_ARREST_PAYLOAD, "family_phone": "not a phone"},
    )
    assert response.status_code == 200
    relief = response.json()["whatsapp_relief"]
    assert relief["wa_family_url"].startswith("https://wa.me/?text=")


def test_analyze_fallback_card_is_red_with_no_invented_signals(
    client: TestClient,
) -> None:
    response = client.post(
        "/api/analyze",
        json={"input_mode": "fallback_card", "fallback_card": "police_threat"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] == "RED"
    assert body["scam_category"] == "digital_arrest"
    assert body["matched_signals"] == []
    assert body["extracted_amount"] is None


def test_analyze_fallback_card_mode_requires_card(client: TestClient) -> None:
    response = client.post("/api/analyze", json={"input_mode": "fallback_card"})
    assert response.status_code == 422


def test_analyze_rejects_card_outside_fallback_mode(client: TestClient) -> None:
    response = client.post(
        "/api/analyze",
        json={"input_mode": "voice_describe", "fallback_card": "police_threat"},
    )
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# 14. POST /api/whatsapp/send — zero-key fallback (no network)
# ---------------------------------------------------------------------------


def test_whatsapp_send_zero_key_returns_share_link(client: TestClient) -> None:
    response = client.post(
        "/api/whatsapp/send",
        json={"message": "KavachVoice safety note for you.", "recipient_role": "self"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "key_not_set_fallback"
    assert "key not set" in body["detail"]
    assert body["wa_url"].startswith("https://wa.me/?text=")


def test_whatsapp_send_requires_minimum_message_length(client: TestClient) -> None:
    response = client.post("/api/whatsapp/send", json={"message": "hi"})
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# 17. POST /api/report-1930
# ---------------------------------------------------------------------------


def test_report_1930_builds_readback_script(client: TestClient) -> None:
    response = client.post(
        "/api/report-1930",
        json={
            "transcript": "They claimed to be CBI and demanded money over a video call.",
            "scam_category": "digital_arrest",
            "scam_label": "Digital Arrest Scam",
            "language": "en-IN",
            "caller_info": "+91 90000 00000",
        },
    )
    assert response.status_code == 200
    body = response.json()

    assert body["helpline_number"] == "1930"
    assert body["portal_url"] == "https://cybercrime.gov.in"
    assert body["scam_category_label"] == "Digital Arrest Scam"
    assert body["demanded_amount"] == "Not specified"
    assert body["incident_timestamp_ist"].endswith(" IST")
    assert len(body["checklist"]) == 3
    assert body["spoken_readback_script"]
    assert body["incident_summary"]


def test_report_1930_localizes_for_bengali(client: TestClient) -> None:
    response = client.post(
        "/api/report-1930",
        json={
            "transcript": "তারা আমার কাছ থেকে টাকা চেয়েছে।",
            "scam_category": "digital_arrest",
            "scam_label": "Digital Arrest Scam",
            "language": "bn-IN",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["scam_category_label"] == "ডিজিটাল অ্যারেস্ট প্রতারণা"
    assert body["demanded_amount"] == "উপলব্ধ নয়"


def test_report_1930_requires_transcript(client: TestClient) -> None:
    response = client.post(
        "/api/report-1930",
        json={"transcript": "", "scam_category": "digital_arrest", "scam_label": "X"},
    )
    assert response.status_code == 422


# ---------------------------------------------------------------------------
# 18. Phase 0 regression — health contract is byte-for-byte unchanged
# ---------------------------------------------------------------------------


def test_health_contract_unchanged_after_phase_one(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == EXPECTED_HEALTH_CONTRACT


def test_all_phase_one_routes_are_registered() -> None:
    paths = {route.path for route in app.routes}
    assert {
        "/api/health",
        "/api/analyze",
        "/api/whatsapp/send",
        "/api/report-1930",
    }.issubset(paths)


# ---------------------------------------------------------------------------
# Phase 6 — WhatsApp relief rationale is never empty (all risks × languages)
# ---------------------------------------------------------------------------

PHASE6_RISK_PAYLOADS = {
    "RED": {"input_mode": "fallback_card", "fallback_card": "police_threat"},
    "AMBER": {
        "transcript": "Please do this immediately, it is very urgent and right now.",
        "confidence": 0.95,
    },
    "GREEN": {
        "transcript": "My clinic confirmed my dentist appointment at 5 PM tomorrow",
        "confidence": 0.95,
    },
}


@pytest.mark.parametrize("risk_level", ["RED", "AMBER", "GREEN"])
@pytest.mark.parametrize("language", ["en-IN", "hi-IN", "bn-IN"])
def test_whatsapp_relief_why_fake_is_never_empty(
    client: TestClient, risk_level: str, language: str
) -> None:
    response = client.post(
        "/api/analyze",
        json={**PHASE6_RISK_PAYLOADS[risk_level], "language": language},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] == risk_level

    relief = body["whatsapp_relief"]
    assert relief["why_fake"].strip() != ""
    # The rationale must also be present inside the shareable message.
    assert relief["why_fake"] in relief["formatted_message"]


@pytest.mark.parametrize(
    ("language", "expected_label"),
    [
        ("en-IN", "No Scam Detected"),
        ("hi-IN", "कोई धोखाधड़ी नहीं मिली"),
        ("bn-IN", "কোনো প্রতারণা পাওয়া যায়নি"),
    ],
)
def test_green_scam_label_and_headline_are_distinct(
    client: TestClient, language: str, expected_label: str
) -> None:
    response = client.post(
        "/api/analyze",
        json={
            "transcript": "My clinic confirmed my dentist appointment at 5 PM tomorrow",
            "confidence": 0.95,
            "language": language,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["risk_level"] == "GREEN"
    assert body["scam_label"] == expected_label
    # The headline must not simply repeat the explanation.
    assert body["headline"] != body["explanation"]
