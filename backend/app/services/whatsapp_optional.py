"""Optional WhatsApp Cloud API dispatch with a zero-key share-link fallback.

The service always produces a valid ``https://wa.me`` URL. It only attempts a
provider dispatch when both credentials are configured *and* a plausible
recipient number is supplied. Tokens are never logged or exposed.
"""

from __future__ import annotations

import logging

import httpx

from app.core.config import Settings
from app.schemas.shield import WhatsAppSendRequest, WhatsAppSendResponse
from app.services.wa_links import build_wa_url, to_wa_digits

logger = logging.getLogger(__name__)

_GRAPH_ENDPOINT = "https://graph.facebook.com/{version}/{phone_id}/messages"
_DISPATCH_TIMEOUT_SECONDS = 8.0

_KEY_NOT_SET_DETAIL = (
    "WhatsApp Cloud API key not set. Use the 1-tap WhatsApp Relief link to "
    "send immediately."
)
_NO_RECIPIENT_DETAIL = (
    "Recipient number unavailable. Use the WhatsApp Relief link to send manually."
)
_PROVIDER_ERROR_DETAIL = (
    "WhatsApp provider error. Use the WhatsApp Relief link to send manually."
)
_SENT_DETAIL = "Message accepted by WhatsApp Cloud API."


async def _post_graph(digits: str, message: str, settings: Settings) -> bool:
    """Dispatch through the WhatsApp Cloud API; return True only on acceptance."""
    url = _GRAPH_ENDPOINT.format(
        version=settings.whatsapp_graph_version,
        phone_id=settings.whatsapp_phone_id,
    )
    headers = {
        "Authorization": f"Bearer {settings.whatsapp_api_token}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": digits,
        "type": "text",
        "text": {"body": message},
    }
    async with httpx.AsyncClient(timeout=_DISPATCH_TIMEOUT_SECONDS) as client:
        response = await client.post(url, headers=headers, json=payload)
    return response.status_code < 300


async def dispatch_whatsapp_relief(
    req: WhatsAppSendRequest, settings: Settings
) -> WhatsAppSendResponse:
    """Return a dispatch result, always carrying a valid shareable URL."""
    digits = to_wa_digits(req.recipient_phone)
    wa_url = build_wa_url(digits, req.message)

    # 1. No Cloud API credentials — zero network calls.
    if not settings.has_whatsapp_cloud:
        return WhatsAppSendResponse(
            status="key_not_set_fallback",
            detail=_KEY_NOT_SET_DETAIL,
            wa_url=wa_url,
        )

    # 2. Credentials present but no usable recipient — share-link fallback.
    if not digits:
        return WhatsAppSendResponse(
            status="key_not_set_fallback",
            detail=_NO_RECIPIENT_DETAIL,
            wa_url=build_wa_url(None, req.message),
        )

    # 3. Attempt the provider dispatch.
    try:
        accepted = await _post_graph(digits, req.message, settings)
    except Exception:  # noqa: BLE001 - network/provider failures degrade safely
        logger.warning("WhatsApp Cloud dispatch failed; returning share link.")
        return WhatsAppSendResponse(
            status="provider_error_fallback",
            detail=_PROVIDER_ERROR_DETAIL,
            wa_url=wa_url,
        )

    if accepted:
        return WhatsAppSendResponse(
            status="sent",
            detail=_SENT_DETAIL,
            wa_url=wa_url,
        )

    return WhatsAppSendResponse(
        status="provider_error_fallback",
        detail=_PROVIDER_ERROR_DETAIL,
        wa_url=wa_url,
    )
