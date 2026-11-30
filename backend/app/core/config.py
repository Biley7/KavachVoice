"""Centralized, typed application configuration.

Design notes for Phase 0:
- All external credentials are OPTIONAL. The service must boot with none of
  them present.
- Configuration is read exclusively from real environment variables. No
  ``.env`` file is required (and none is read by the application itself);
  ``docker compose`` is responsible for injecting variables into the
  container, optionally sourced from a repo-root ``.env`` file.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings loaded from the environment."""

    model_config = SettingsConfigDict(
        # The application never depends on a ``.env`` file being present.
        env_file=None,
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "KavachVoice API"
    app_env: str = "production"

    # Optional integrations. Empty string means "not configured".
    gemini_api_key: str = ""
    # Overridable via the GEMINI_MODEL environment variable.
    gemini_model: str = "gemini-3.5-flash-lite"
    whatsapp_api_token: str = ""
    whatsapp_phone_id: str = ""
    # Documented, configurable Graph API version for WhatsApp Cloud dispatch.
    whatsapp_graph_version: str = "v21.0"

    @property
    def has_gemini_key(self) -> bool:
        """True when a Gemini credential is configured (Phase 1 naming)."""
        return bool(self.gemini_api_key.strip())

    @property
    def has_whatsapp_cloud(self) -> bool:
        """True only when BOTH WhatsApp Cloud API credentials are configured."""
        return bool(self.whatsapp_api_token.strip()) and bool(
            self.whatsapp_phone_id.strip()
        )

    @property
    def llm_deep_check_enabled(self) -> bool:
        """True when an LLM deep-check credential is configured."""
        return self.has_gemini_key

    @property
    def whatsapp_auto_push_enabled(self) -> bool:
        """True only when BOTH WhatsApp Cloud API credentials are configured."""
        return self.has_whatsapp_cloud

    @property
    def offline_shield_ready(self) -> bool:
        """Foundation/offline-mode readiness.

        Phase 0 only asserts that the offline-first foundation is configured.
        It is NOT proof that the future scam classifier exists yet.
        """
        return True


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the process-wide settings singleton."""
    return Settings()
