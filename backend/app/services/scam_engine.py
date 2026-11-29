"""Deterministic multilingual scam classifier for KavachVoice.

This module is the offline intelligence core. It performs genuine rule-based
classification over already-transcribed text:

- Language resolution (English, Hindi/Devanagari, Bengali, Romanized
  Hinglish/Benglish, and natural code-switching).
- Indian currency amount extraction and normalization.
- Weighted scoring across five core Indian scam vectors.
- Coercion/urgency boosters that raise the score and produce transparent
  ``TriggerHighlight`` entries.
- Anti-false-reassurance and noise guards.

Everything here is deterministic, bounded (0-100), and requires no network or
credentials.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Optional

from app.schemas.shield import (
    AnalyzeRequest,
    ResolvedLanguage,
    RiskLevel,
    TriggerHighlight,
)

# ---------------------------------------------------------------------------
# Tunable thresholds
# ---------------------------------------------------------------------------

RED_THRESHOLD = 60
LOW_CONFIDENCE_THRESHOLD = 0.65
GREEN_CONFIDENCE_THRESHOLD = 0.75
MIN_CLEAR_WORDS = 4
COERCION_BOOST_CAP = 18
MAX_HIGHLIGHTS = 8

# ---------------------------------------------------------------------------
# Language detection
# ---------------------------------------------------------------------------

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_BENGALI_RE = re.compile(r"[\u0980-\u09FF]")

_HINGLISH_MARKERS = (
    "bol rahe",
    "mera",
    "paise",
    "bijli",
    "kat jayega",
    "khata",
    "nahi",
    "karna",
    "bhej",
    "thana",
    "bhai",
)

_BENGLISH_MARKERS = (
    "bolche",
    "amar",
    "taka",
    "kato",
    "biddut",
    "ekhon",
    "korben",
    "police",
    "baba",
    "ma",
    "kache",
)

# A Romanized winner must beat the other list outright and clear this bar, so
# English sentences that happen to contain a single shared word (e.g. "police")
# do not get misclassified as an Indic language.
_MARKER_MIN_SCORE = 2

# ---------------------------------------------------------------------------
# Amount extraction
# ---------------------------------------------------------------------------

_ASCII_DIGIT_MAP = {
    **{chr(0x0966 + i): str(i) for i in range(10)},  # Devanagari ०-९
    **{chr(0x09E6 + i): str(i) for i in range(10)},  # Bengali ০-৯
}

_NUM = r"[0-9][0-9,]*(?:\.[0-9]+)?"

_MULTIPLIERS: dict[str, int] = {
    "lakh": 100000,
    "lakhs": 100000,
    "lac": 100000,
    "lacs": 100000,
    "crore": 10000000,
    "crores": 10000000,
    "cr": 10000000,
    "hazar": 1000,
    "hazaar": 1000,
    "hajar": 1000,
    "thousand": 1000,
    "k": 1000,
    "हज़ार": 1000,
    "हजार": 1000,
    "হাজার": 1000,
}

_MULT_ALTERNATION = "|".join(
    sorted((re.escape(word) for word in _MULTIPLIERS), key=len, reverse=True)
)

_AMOUNT_PATTERNS: tuple[re.Pattern[str], ...] = (
    # ₹50,000 / Rs. 10 / INR 500 / रु. 500
    re.compile(
        rf"(?:₹|\brs\b\.?|\binr\b|रु\.?)\s*(?P<num>{_NUM})",
        re.IGNORECASE,
    ),
    # 50 hazar / 2 lakh / 50k / 200 crore
    re.compile(rf"(?P<num>{_NUM})\s*(?P<mult>{_MULT_ALTERNATION})\b", re.IGNORECASE),
    # 10 rupees / 50000 rupaye / ১০ taka / 50,000 টাকা
    # A trailing ``(?!\w)`` replaces ``\b``: Indic currency words such as "টাকা"
    # end in a combining vowel mark, which is not a ``\w`` character, so ``\b``
    # would never fire and the suffix form would be missed.
    re.compile(
        rf"(?P<num>{_NUM})\s*(?:rupees?|rupaye|rupaya|rupaiya|taka|টাকা|रुपये|রুপি)(?!\w)",
        re.IGNORECASE,
    ),
    # rupees 10 / taka 500
    re.compile(
        rf"(?:rupees?|rupaye|rupaya|taka|টাকা|रुपये)\s*(?P<num>{_NUM})",
        re.IGNORECASE,
    ),
)

# ---------------------------------------------------------------------------
# Scam vectors and their weighted signals
# ---------------------------------------------------------------------------

# Iteration order doubles as tie-break priority: earlier = more specific.
CATEGORY_PRIORITY: tuple[str, ...] = (
    "digital_arrest",
    "otp_screenshare",
    "upi_collect_qr",
    "kyc_sim_block",
    "electricity_cutoff",
)

CATEGORY_LABELS: dict[str, str] = {
    "digital_arrest": "Digital Arrest Threat",
    "electricity_cutoff": "Electricity Disconnection Threat",
    "upi_collect_qr": "UPI / QR Payment Trap",
    "kyc_sim_block": "KYC / SIM Block Threat",
    "otp_screenshare": "OTP / Screen-Share Request",
}

# Optional per-phrase label overrides for finer transparency.
SPECIAL_LABELS: dict[str, str] = {
    "otp": "OTP / PIN Request",
    "one time password": "OTP / PIN Request",
    "ओटीपी": "OTP / PIN Request",
    "ওটিপি": "OTP / PIN Request",
    "upi pin": "UPI PIN Request",
    "enter upi pin": "UPI PIN Request",
    "पिन डालो": "UPI PIN Request",
    "পিন দিন": "UPI PIN Request",
    "scan qr": "QR Payment Trap",
    "qr code": "QR Payment Trap",
    "क्यूआर": "QR Payment Trap",
    "কিউআর": "QR Payment Trap",
}

CATEGORY_SIGNALS: dict[str, dict[str, int]] = {
    "digital_arrest": {
        "digital arrest": 65,
        "डिजिटल अरेस्ट": 65,
        "ডিজিটাল অ্যারেস্ট": 65,
        "arrest warrant": 55,
        "aadhaar misused": 55,
        "गिरफ्तार": 50,
        "গ্রেপ্তার": 50,
        "stay on camera": 50,
        "cbi": 45,
        "सीबीआई": 45,
        "money laundering": 45,
        "do not disconnect": 45,
        "call mat katna": 45,
        "kono call katben na": 45,
        "पुलिस": 45,
        "পুলিশ": 45,
        "थाना": 45,
        "thana": 45,
        "ncb": 40,
        "customs": 40,
        "mdma": 40,
        "fedex": 35,
        "dhl": 35,
        "drugs": 35,
        "police station": 35,
        "parcel": 30,
        "पार्सल": 30,
        "পার্শেল": 30,
        "police": 30,
        "aadhaar": 30,
        "skype": 25,
        "video call": 20,
        "ed": 25,
    },
    "electricity_cutoff": {
        "power cut": 62,
        "light kat": 60,
        "कनेक्शन कट": 60,
        "লাইন কেটে": 60,
        "line kete jabe": 60,
        "bill pending": 55,
        "biddut": 55,
        "bijli": 50,
        "disconnection": 50,
        "बिजली": 50,
        "বিদ্যুৎ": 50,
        "bill update": 45,
        "10 rupees": 45,
        "rs 10": 45,
        "electricity": 40,
        "tonight 9": 40,
        "9:30 pm": 40,
        "apk": 40,
        "बिल": 30,
        "বিল": 30,
        "meter": 25,
    },
    "upi_collect_qr": {
        "enter upi pin": 65,
        "pin dite bolche": 65,
        "upi pin": 60,
        "scan qr": 55,
        "qr code": 55,
        "collect request": 55,
        "pin dalo": 55,
        "पिन डालो": 55,
        "কিউআর": 55,
        "পিন দিন": 55,
        "टাকা ঢুকবে": 55,
        "receive money": 50,
        "army officer": 45,
        "cashback": 35,
        "refund": 35,
        "olx": 35,
        "gpay": 25,
        "phonepe": 25,
        "paytm": 25,
    },
    "kyc_sim_block": {
        "kyc": 60,
        "account block": 60,
        "account freeze": 60,
        "sim block": 60,
        "केवाईसी": 60,
        "सिम बंद": 60,
        "ব্যাংক অ্যাকাউন্ট বন্ধ": 60,
        "কেওয়াইসি": 60,
        "সিম বন্ধ": 60,
        "pan update": 50,
        "trai": 45,
        "pan card": 40,
        "telecom": 30,
        "sbi": 20,
        "hdfc": 20,
        "icici": 20,
        "khata bandh": 55,
        "खाता बंद": 55,
        "2 hours": 25,
    },
    "otp_screenshare": {
        "one time password": 65,
        "anydesk": 65,
        "teamviewer": 65,
        "rustdesk": 65,
        "otp": 60,
        "quicksupport": 60,
        "screen share": 60,
        "ओटीपी": 60,
        "स्क्रीन शेयर": 60,
        "ওটিপি": 60,
        "স্ক্রিন শেয়ার": 60,
        "remote access": 55,
        "9 digit code": 55,
    },
}

# phrase -> (label, weight)
COERCION_SIGNALS: dict[str, tuple[str, int]] = {
    "do not tell anyone": ("Urgency Pressure", 8),
    "safe account": ("Payment Pressure", 8),
    "verification account": ("Payment Pressure", 8),
    "immediately": ("Urgency Pressure", 6),
    "right now": ("Urgency Pressure", 6),
    "10 minutes": ("Urgency Pressure", 6),
    "urgent": ("Urgency Pressure", 6),
    "transfer": ("Payment Pressure", 6),
    "तुरंत": ("Urgency Pressure", 6),
    "जल्दी": ("Urgency Pressure", 6),
    "এখনই": ("Urgency Pressure", 6),
    "jail": ("Urgency Pressure", 8),
    "secret": ("Urgency Pressure", 5),
    "किसी को मत बताना": ("Urgency Pressure", 8),
    "কাউকে বলবেন না": ("Urgency Pressure", 8),
}

_HIGH_SEVERITY_WEIGHT = 45
_HIGH_COERCION_WEIGHT = 8

# ---------------------------------------------------------------------------
# Result model
# ---------------------------------------------------------------------------


@dataclass
class AnalysisResult:
    """Internal deterministic verdict produced by the offline engine."""

    risk_level: RiskLevel
    risk_score: int
    scam_category: str
    detected_language: ResolvedLanguage
    matched_signals: list[TriggerHighlight] = field(default_factory=list)
    extracted_amount: Optional[str] = None
    needs_clarification: bool = False
    show_fallback_cards: bool = False


# ---------------------------------------------------------------------------
# Matching helpers
# ---------------------------------------------------------------------------

_ASCII_PHRASE_RE = re.compile(r"^[a-z0-9 .:\-]+$")
_pattern_cache: dict[str, re.Pattern[str]] = {}


def _phrase_pattern(phrase: str) -> re.Pattern[str]:
    cached = _pattern_cache.get(phrase)
    if cached is not None:
        return cached
    if _ASCII_PHRASE_RE.match(phrase):
        pattern = re.compile(
            r"(?<![a-z0-9])" + re.escape(phrase) + r"(?![a-z0-9])"
        )
    else:
        pattern = re.compile(re.escape(phrase))
    _pattern_cache[phrase] = pattern
    return pattern


def _matches(text: str, phrase: str) -> bool:
    return _phrase_pattern(phrase).search(text) is not None


def _normalize(text: str) -> str:
    """Lowercase and collapse whitespace for consistent matching."""
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def _word_count(normalized: str) -> int:
    return len(normalized.split()) if normalized else 0


# ---------------------------------------------------------------------------
# Language resolution
# ---------------------------------------------------------------------------


def resolve_language(text: str, requested: str = "auto") -> ResolvedLanguage:
    """Resolve the transcript language, honouring an explicit user choice."""
    if requested in ("en-IN", "hi-IN", "bn-IN"):
        return requested  # type: ignore[return-value]

    raw = text or ""
    devanagari = len(_DEVANAGARI_RE.findall(raw))
    bengali = len(_BENGALI_RE.findall(raw))

    if devanagari or bengali:
        if devanagari > bengali:
            return "hi-IN"
        if bengali > devanagari:
            return "bn-IN"
        # Equal non-zero counts: fall through to Romanized signals below.

    normalized = _normalize(raw)
    hinglish = sum(1 for marker in _HINGLISH_MARKERS if _matches(normalized, marker))
    benglish = sum(1 for marker in _BENGLISH_MARKERS if _matches(normalized, marker))

    if hinglish >= _MARKER_MIN_SCORE and hinglish > benglish:
        return "hi-IN"
    if benglish >= _MARKER_MIN_SCORE and benglish > hinglish:
        return "bn-IN"
    return "en-IN"


# ---------------------------------------------------------------------------
# Amount extraction
# ---------------------------------------------------------------------------


def _to_ascii_digits(text: str) -> str:
    return "".join(_ASCII_DIGIT_MAP.get(ch, ch) for ch in text)


def _format_inr(value: float) -> str:
    if value != int(value):
        return f"₹{value:,.2f}"
    number = str(int(value))
    if len(number) <= 3:
        return f"₹{number}"

    last_three = number[-3:]
    rest = number[:-3]
    groups: list[str] = []
    while len(rest) > 2:
        groups.insert(0, rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.insert(0, rest)
    return "₹" + ",".join(groups + [last_three])


def extract_amount(text: str) -> Optional[str]:
    """Extract and normalize the first Indian currency amount in ``text``.

    Only values carrying a currency marker (symbol/word or multiplier) are
    accepted, so phone numbers, dates, and OTPs are never mistaken for money.
    """
    if not text:
        return None

    normalized = _to_ascii_digits(text)
    candidates: list[tuple[int, float]] = []

    for pattern in _AMOUNT_PATTERNS:
        for match in pattern.finditer(normalized):
            raw_number = match.group("num")
            if not raw_number:
                continue
            try:
                value = float(raw_number.replace(",", ""))
            except ValueError:
                continue
            multiplier = match.groupdict().get("mult")
            if multiplier:
                value *= _MULTIPLIERS.get(multiplier.lower(), 1)
            candidates.append((match.start(), value))

    if not candidates:
        return None

    candidates.sort(key=lambda item: item[0])
    return _format_inr(candidates[0][1])


# ---------------------------------------------------------------------------
# Classification
# ---------------------------------------------------------------------------


def _score_categories(normalized: str) -> tuple[dict[str, int], dict[str, list[tuple[str, int]]]]:
    scores = {category: 0 for category in CATEGORY_PRIORITY}
    hits: dict[str, list[tuple[str, int]]] = {
        category: [] for category in CATEGORY_PRIORITY
    }
    for category, signals in CATEGORY_SIGNALS.items():
        for phrase, weight in signals.items():
            if _matches(normalized, phrase):
                scores[category] += weight
                hits[category].append((phrase, weight))
    return scores, hits


def _pick_category(scores: dict[str, int]) -> tuple[Optional[str], int]:
    best_category: Optional[str] = None
    best_score = 0
    for category in CATEGORY_PRIORITY:
        if scores[category] > best_score:
            best_score = scores[category]
            best_category = category
    return best_category, best_score


def _coercion_hits(normalized: str) -> list[tuple[str, int, str]]:
    hits: list[tuple[str, int, str]] = []
    for phrase, (label, weight) in COERCION_SIGNALS.items():
        if _matches(normalized, phrase):
            hits.append((phrase, weight, label))
    return hits


def _build_highlights(
    category: Optional[str],
    category_hits: list[tuple[str, int]],
    coercion_hits: list[tuple[str, int, str]],
) -> list[TriggerHighlight]:
    highlights: list[TriggerHighlight] = []
    default_label = CATEGORY_LABELS.get(category, "Suspicious Signal") if category else ""

    for phrase, weight in sorted(category_hits, key=lambda item: -item[1]):
        highlights.append(
            TriggerHighlight(
                label=SPECIAL_LABELS.get(phrase, default_label),
                matched_phrase=phrase,
                severity="high" if weight >= _HIGH_SEVERITY_WEIGHT else "medium",
            )
        )
    for phrase, weight, label in sorted(coercion_hits, key=lambda item: -item[1]):
        highlights.append(
            TriggerHighlight(
                label=label,
                matched_phrase=phrase,
                severity="high" if weight >= _HIGH_COERCION_WEIGHT else "medium",
            )
        )
    return highlights[:MAX_HIGHLIGHTS]


def _clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def _amber_score(top_score: int) -> int:
    return _clamp(top_score, 40, RED_THRESHOLD - 1)


def _fallback_card_result(req: AnalyzeRequest, normalized: str) -> AnalysisResult:
    scores, hits = _score_categories(normalized)
    coercion = _coercion_hits(normalized)
    top_category, top_score = _pick_category(scores)

    card = req.fallback_card
    if card == "police_threat":
        category = "digital_arrest"
    elif card == "payment_link":
        category = (
            top_category if (top_category and top_score >= 40) else "suspicious_pressure"
        )
    else:  # otp_kyc
        if scores["otp_screenshare"] > 0 and scores["otp_screenshare"] >= scores["kyc_sim_block"]:
            category = "otp_screenshare"
        elif scores["kyc_sim_block"] > 0:
            category = "kyc_sim_block"
        else:
            category = "otp_screenshare"

    highlights = _build_highlights(
        top_category, hits[top_category] if top_category else [], coercion
    )
    return AnalysisResult(
        risk_level="RED",
        risk_score=85,
        scam_category=category,
        detected_language=resolve_language(req.transcript, req.language),
        matched_signals=highlights,
        extracted_amount=extract_amount(req.transcript),
        needs_clarification=False,
        show_fallback_cards=False,
    )


def analyze_transcript(req: AnalyzeRequest) -> AnalysisResult:
    """Run the full deterministic offline classification pipeline."""
    raw = req.transcript or ""
    normalized = _normalize(raw)
    language = resolve_language(raw, req.language)
    amount = extract_amount(raw)

    # 1. Fallback card override takes priority.
    if req.input_mode == "fallback_card" and req.fallback_card is not None:
        return _fallback_card_result(req, normalized)

    scores, hits = _score_categories(normalized)
    coercion = _coercion_hits(normalized)
    top_category, top_score = _pick_category(scores)

    if top_category:
        boost = min(sum(weight for _, weight, _ in coercion), COERCION_BOOST_CAP)
        top_score = min(100, top_score + boost)

    is_noise = (
        not normalized
        or _word_count(normalized) < MIN_CLEAR_WORDS
        or req.confidence < LOW_CONFIDENCE_THRESHOLD
    )
    show_cards = req.failed_attempts >= 2

    # 2. Noise/confidence guard — never GREEN, but never downgrade a strong signal.
    if is_noise:
        if top_category and top_score >= RED_THRESHOLD:
            return AnalysisResult(
                risk_level="RED",
                risk_score=_clamp(top_score, RED_THRESHOLD, 100),
                scam_category=top_category,
                detected_language=language,
                matched_signals=_build_highlights(
                    top_category, hits[top_category], coercion
                ),
                extracted_amount=amount,
            )
        return AnalysisResult(
            risk_level="AMBER",
            risk_score=_amber_score(0),
            scam_category="unclear_audio",
            detected_language=language,
            matched_signals=_build_highlights(
                top_category, hits[top_category] if top_category else [], coercion
            ),
            extracted_amount=amount,
            needs_clarification=True,
            show_fallback_cards=show_cards,
        )

    # 3. Strong, specific scam match.
    if top_category and top_score >= RED_THRESHOLD:
        return AnalysisResult(
            risk_level="RED",
            risk_score=_clamp(top_score, RED_THRESHOLD, 100),
            scam_category=top_category,
            detected_language=language,
            matched_signals=_build_highlights(top_category, hits[top_category], coercion),
            extracted_amount=amount,
        )

    # 4. Suspicious but not confirmed — pressure/ambiguous guard.
    if top_score > 0 or coercion:
        return AnalysisResult(
            risk_level="AMBER",
            risk_score=_amber_score(top_score),
            scam_category="suspicious_pressure",
            detected_language=language,
            matched_signals=_build_highlights(
                top_category, hits[top_category] if top_category else [], coercion
            ),
            extracted_amount=amount,
            needs_clarification=True,
            show_fallback_cards=show_cards,
        )

    # 5. Clear transcript, confident, no triggers.
    if req.confidence >= GREEN_CONFIDENCE_THRESHOLD:
        return AnalysisResult(
            risk_level="GREEN",
            risk_score=5,
            scam_category="likely_safe",
            detected_language=language,
            matched_signals=[],
            extracted_amount=amount,
        )

    return AnalysisResult(
        risk_level="AMBER",
        risk_score=_amber_score(0),
        scam_category="unclear_audio",
        detected_language=language,
        matched_signals=[],
        extracted_amount=amount,
        needs_clarification=True,
        show_fallback_cards=show_cards,
    )
