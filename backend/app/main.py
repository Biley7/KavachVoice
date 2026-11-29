"""FastAPI application factory for KavachVoice."""

from __future__ import annotations

from fastapi import FastAPI

from app.api.routes import router as api_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        summary="Voice-first real-time scam and UPI panic shield for India.",
        description=(
            "Phase 1 backend intelligence: deterministic multilingual scam "
            "classification, localized WhatsApp Relief, and 1930 reporting. "
            "Live voice capture arrives in a later phase."
        ),
    )
    app.include_router(api_router)
    return app


app = create_app()
