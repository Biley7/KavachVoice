"""WhatsApp share-link helpers shared by the relief and dispatch services."""

from __future__ import annotations

import re
from typing import Optional
from urllib.parse import quote


def to_wa_digits(phone: Optional[str]) -> Optional[str]:
    """Normalize an Indian phone number to WhatsApp ``wa.me`` digits.

    Returns ``None`` for missing or implausible numbers so callers fall back to
    the generic share link instead of building a malformed recipient URL.
    """
    if not phone:
        return None

    digits = re.sub(r"\D", "", phone)
    if not digits:
        return None

    if len(digits) == 10 and digits[0] in "6789":
        return "91" + digits
    if len(digits) == 11 and digits.startswith("0") and digits[1] in "6789":
        return "91" + digits[1:]
    if len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
        return digits
    return None


def build_wa_url(digits: Optional[str], message: str) -> str:
    """Build a shareable ``https://wa.me`` URL, falling back to generic share."""
    text = quote(message, safe="")
    if digits:
        return f"https://wa.me/{digits}?text={text}"
    return f"https://wa.me/?text={text}"
