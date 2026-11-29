"""Deterministic tests for the Phase 0 health contract.

These tests never touch the network or any external service.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, get_settings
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


@pytest.fixture(autouse=True)
def clear_optional_credentials(monkeypatch: pytest.MonkeyPatch) -> None:
    """Guarantee a zero-key environment for every test."""
    for var in OPTIONAL_CREDENTIAL_ENV_VARS:
        monkeypatch.delenv(var, raising=False)
    get_settings.cache_clear()


@pytest.fixture(autouse=True)
def reset_settings_cache() -> None:
    """Ensure configuration is re-resolved from a clean cache each test."""
    get_settings.cache_clear()
    yield
    app.dependency_overrides.clear()
    get_settings.cache_clear()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


def test_health_endpoint_returns_200(client: TestClient) -> None:
    """1. Health endpoint returns HTTP 200."""
    response = client.get("/api/health")
    assert response.status_code == 200


def test_health_response_matches_contract(client: TestClient) -> None:
    """2. Health response matches the defined response contract exactly."""
    response = client.get("/api/health")
    assert response.json() == EXPECTED_HEALTH_CONTRACT


def test_application_starts_without_optional_keys(client: TestClient) -> None:
    """3. Missing API keys do not prevent application startup."""
    settings = Settings()
    assert settings.llm_deep_check_enabled is False
    assert settings.whatsapp_auto_push_enabled is False
    assert client.get("/api/health").status_code == 200


def test_integration_status_reflects_configured_credentials(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """4a. Configured credentials are reported as configured."""
    monkeypatch.setenv("GEMINI_API_KEY", "configured-gemini-key")
    monkeypatch.setenv("WHATSAPP_API_TOKEN", "configured-wa-token")
    monkeypatch.setenv("WHATSAPP_PHONE_ID", "configured-wa-phone-id")
    get_settings.cache_clear()

    payload = client.get("/api/health").json()
    assert payload["llm_deep_check"] == "configured"
    assert payload["whatsapp_auto_push"] == "configured"


def test_partial_whatsapp_credentials_report_not_configured(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """4b. WhatsApp auto-push requires BOTH credentials."""
    monkeypatch.setenv("WHATSAPP_API_TOKEN", "configured-wa-token")
    get_settings.cache_clear()

    payload = client.get("/api/health").json()
    assert payload["whatsapp_auto_push"] == "key not set"


def test_credentials_are_never_exposed(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """5. Credential values never appear in the health response."""
    secrets = {
        "GEMINI_API_KEY": "super-secret-gemini-value",
        "WHATSAPP_API_TOKEN": "super-secret-wa-token",
        "WHATSAPP_PHONE_ID": "super-secret-wa-phone",
    }
    for key, value in secrets.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()

    response = client.get("/api/health")
    for value in secrets.values():
        assert value not in response.text
    assert set(response.json().keys()) == set(EXPECTED_HEALTH_CONTRACT.keys())
