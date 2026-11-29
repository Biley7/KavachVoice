"""Deterministic tests for the offline multilingual scam engine.

No network, no credentials. Every expectation is derived from the actual
transcript text.
"""

from __future__ import annotations

import pytest

from app.schemas.shield import AnalyzeRequest
from app.services.scam_engine import (
    analyze_transcript,
    extract_amount,
    resolve_language,
)


def _analyze(**kwargs) -> "object":
    return analyze_transcript(AnalyzeRequest(**kwargs))


# ---------------------------------------------------------------------------
# Language resolution
# ---------------------------------------------------------------------------


def test_explicit_language_is_respected() -> None:
    assert resolve_language("anything", "hi-IN") == "hi-IN"
    assert resolve_language("anything", "bn-IN") == "bn-IN"
    assert resolve_language("anything", "en-IN") == "en-IN"


def test_devanagari_resolves_to_hindi() -> None:
    assert resolve_language("मुझे पार्सल मिला है", "auto") == "hi-IN"


def test_bengali_script_resolves_to_bengali() -> None:
    assert resolve_language("আমার টাকা চাই", "auto") == "bn-IN"


def test_romanized_hinglish_markers() -> None:
    assert resolve_language("mera paise bhej do, bijli kat jayega", "auto") == "hi-IN"


def test_romanized_benglish_markers() -> None:
    assert resolve_language("amar kache bolche taka kato biddut", "auto") == "bn-IN"


def test_english_defaults_when_markers_are_weak() -> None:
    # A single shared word ("police") must not flip the language to Bengali.
    assert resolve_language("The police officer called me yesterday", "auto") == "en-IN"


# ---------------------------------------------------------------------------
# Amount extraction
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Please pay ₹50,000 now", "₹50,000"),
        ("Send Rs. 10 and your bill is cleared", "₹10"),
        ("You owe 10 rupees only", "₹10"),
        ("Transfer 50000 rupaye immediately", "₹50,000"),
        ("Deposit 50 hazar to the safe account", "₹50,000"),
        ("A refund of 2 lakh is waiting", "₹2,00,000"),
        ("আপনার ৫০,০০০ টাকা ফেরত পাবেন", "₹50,000"),
        ("Pay ₹10 to avoid disconnection", "₹10"),
        ("Send 10 taka to confirm", "₹10"),
        ("Just transfer 50k and it is done", "₹50,000"),
        ("Your account balance is ₹2,00,000", "₹2,00,000"),
    ],
)
def test_extract_amount_supported_forms(text: str, expected: str) -> None:
    assert extract_amount(text) == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Call me back on 9876543210", None),
        ("Your OTP is 123456, do not share it", None),
        ("The meeting is at 5 pm tomorrow", None),
        ("Scheduled for 12/03/2026 at 9:30 pm", None),
        ("Reference number 4001234567890", None),
    ],
)
def test_extract_amount_ignores_non_monetary_numbers(
    text: str, expected: str | None
) -> None:
    assert extract_amount(text) == expected


# ---------------------------------------------------------------------------
# 1. Hindi/Hinglish digital arrest
# ---------------------------------------------------------------------------

DIGITAL_ARREST_HINGLISH = (
    "Sir bol rahe hain CBI se call hai, mera Aadhaar money laundering mein use hua "
    "hai, mujhe digital arrest karenge. Abhi safe account mein 50000 rupaye "
    "transfer karo aur call mat katna."
)


def test_case1_digital_arrest_hinglish() -> None:
    result = _analyze(
        transcript=DIGITAL_ARREST_HINGLISH,
        language="auto",
        confidence=0.95,
        input_mode="demo",
        failed_attempts=0,
    )
    assert result.risk_level == "RED"
    assert result.detected_language == "hi-IN"
    assert result.scam_category == "digital_arrest"
    assert result.extracted_amount == "₹50,000"
    assert any(signal.severity == "high" for signal in result.matched_signals)


# ---------------------------------------------------------------------------
# 2. Electricity ₹10 cutoff
# ---------------------------------------------------------------------------


def test_case2_electricity_cutoff() -> None:
    result = _analyze(
        transcript=(
            "Your electricity bill is pending. Tonight 9 pm your power will be cut "
            "unless you pay 10 rupees and download this apk to update your bill, "
            "otherwise disconnection will happen."
        ),
        confidence=0.9,
        input_mode="demo",
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "electricity_cutoff"
    assert result.extracted_amount == "₹10"


# ---------------------------------------------------------------------------
# 3. Bengali UPI QR / OTP trap (script + romanized)
# ---------------------------------------------------------------------------


def test_case3_bengali_script_upi_trap() -> None:
    result = _analyze(
        transcript=(
            "কিছু লোক বলছে টাকা ঢুকবে, কিউআর স্ক্যান করুন আর ইউপিআই পিন দিন। "
            "এটা ওটিপি চাওয়ার প্রতারণা।"
        ),
        language="auto",
        confidence=0.9,
    )
    assert result.risk_level == "RED"
    assert result.detected_language == "bn-IN"
    assert result.scam_category == "upi_collect_qr"


def test_case3_romanized_benglish_upi_trap() -> None:
    result = _analyze(
        transcript=(
            "Amar kache keu bolche, taka pathate QR code scan korun ar UPI pin din, "
            "OTP o chai."
        ),
        language="auto",
        confidence=0.9,
    )
    assert result.risk_level == "RED"
    assert result.detected_language == "bn-IN"
    assert result.scam_category == "upi_collect_qr"


# ---------------------------------------------------------------------------
# 4. KYC / SIM block
# ---------------------------------------------------------------------------


def test_case4_kyc_sim_block() -> None:
    result = _analyze(
        transcript=(
            "Dear customer your KYC is expiring in 2 hours. Your SIM block will "
            "happen and you must update your PAN card now."
        ),
        confidence=0.9,
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "kyc_sim_block"


# ---------------------------------------------------------------------------
# 5. OTP / AnyDesk / screen-share
# ---------------------------------------------------------------------------


def test_case5_otp_screenshare() -> None:
    result = _analyze(
        transcript=(
            "Please install AnyDesk and tell me the OTP I just sent to your phone."
        ),
        confidence=0.9,
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "otp_screenshare"


# ---------------------------------------------------------------------------
# 6. Low confidence
# ---------------------------------------------------------------------------


def test_case6_low_confidence_is_amber_never_green() -> None:
    result = _analyze(
        transcript="Hello, am I speaking with Ramesh? I am calling about something.",
        confidence=0.42,
    )
    assert result.risk_level == "AMBER"
    assert result.scam_category == "unclear_audio"
    assert result.needs_clarification is True
    assert result.risk_level != "GREEN"


# ---------------------------------------------------------------------------
# 7. Strong scam signal with low confidence
# ---------------------------------------------------------------------------


def test_case7_strong_signal_with_low_confidence_stays_red() -> None:
    result = _analyze(
        transcript="Install AnyDesk on your phone right now.",
        confidence=0.5,
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "otp_screenshare"


# ---------------------------------------------------------------------------
# 8. Short / noisy transcript
# ---------------------------------------------------------------------------


def test_case8_short_transcript_is_amber() -> None:
    result = _analyze(transcript="hello hello", confidence=0.9)
    assert result.risk_level == "AMBER"
    assert result.scam_category == "unclear_audio"
    assert result.needs_clarification is True


# ---------------------------------------------------------------------------
# 9. Two failed attempts
# ---------------------------------------------------------------------------


def test_case9_failed_attempts_enable_fallback_cards() -> None:
    result = _analyze(transcript="hmm what", confidence=0.9, failed_attempts=2)
    assert result.risk_level == "AMBER"
    assert result.show_fallback_cards is True


# ---------------------------------------------------------------------------
# 10. Fallback card override
# ---------------------------------------------------------------------------


def test_case10_police_threat_card() -> None:
    result = _analyze(input_mode="fallback_card", fallback_card="police_threat")
    assert result.risk_level == "RED"
    assert result.scam_category == "digital_arrest"
    assert result.matched_signals == []


def test_case10_payment_link_card_defaults_to_suspicious_pressure() -> None:
    result = _analyze(input_mode="fallback_card", fallback_card="payment_link")
    assert result.risk_level == "RED"
    assert result.scam_category == "suspicious_pressure"


def test_case10_otp_kyc_card_defaults_to_otp_screenshare() -> None:
    result = _analyze(input_mode="fallback_card", fallback_card="otp_kyc")
    assert result.risk_level == "RED"
    assert result.scam_category == "otp_screenshare"


def test_case10_otp_kyc_card_prefers_kyc_evidence() -> None:
    result = _analyze(
        input_mode="fallback_card",
        fallback_card="otp_kyc",
        transcript="They said my KYC and account will be blocked.",
    )
    assert result.risk_level == "RED"
    assert result.scam_category == "kyc_sim_block"


# ---------------------------------------------------------------------------
# 11. Benign everyday conversation
# ---------------------------------------------------------------------------


def test_case11_benign_conversation_is_green() -> None:
    result = _analyze(
        transcript="My clinic confirmed my dentist appointment at 5 PM tomorrow",
        confidence=0.95,
    )
    assert result.risk_level == "GREEN"
    assert result.scam_category == "likely_safe"
    assert result.needs_clarification is False


# ---------------------------------------------------------------------------
# Guard: isolated urgency must not alone produce RED
# ---------------------------------------------------------------------------


def test_isolated_urgency_is_amber_not_red() -> None:
    result = _analyze(
        transcript="Please do this immediately, it is very urgent and right now.",
        confidence=0.95,
    )
    assert result.risk_level == "AMBER"
    assert result.scam_category == "suspicious_pressure"
    assert result.needs_clarification is True
