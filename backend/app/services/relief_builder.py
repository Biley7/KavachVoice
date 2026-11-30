"""Localized verdict, WhatsApp relief, and 1930 reporting composition.

All generators are deterministic and offline. They compose output from the
supplied classification result only — no incident detail is ever invented.
"""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from typing import Optional

from app.schemas.shield import (
    Report1930Request,
    Report1930Response,
    WhatsAppReliefPayload,
)
from app.services.wa_links import build_wa_url, to_wa_digits

_CATEGORY_KEYS = (
    "digital_arrest",
    "electricity_cutoff",
    "upi_collect_qr",
    "kyc_sim_block",
    "otp_screenshare",
    "unclear_audio",
    "suspicious_pressure",
    "likely_safe",
)

_AMOUNT_SENTENCE: dict[str, str] = {
    "en-IN": " They are asking for {amount}.",
    "hi-IN": " वे {amount} माँग रहे हैं।",
    "bn-IN": " তারা {amount} চাইছে।",
}

_FAMILY_INTRO: dict[str, str] = {
    "en-IN": "Hi {name}, this is a safety note from KavachVoice.",
    "hi-IN": "नमस्ते {name}, यह KavachVoice की ओर से एक सुरक्षा संदेश है।",
    "bn-IN": "নমস্কার {name}, এটি KavachVoice-এর একটি নিরাপত্তা বার্তা।",
}

# Which localized label introduces the relief rationale for each risk level.
_REASON_LABEL_KEY: dict[str, str] = {
    "RED": "why_risky",
    "AMBER": "why_paused",
    "GREEN": "safety_summary",
}

# Safety net: the "why" line must NEVER be empty for any risk level/language.
_RISK_WHY_FALLBACK: dict[str, dict[str, str]] = {
    "RED": {
        "en-IN": (
            "This matches a known scam pattern. Genuine organisations never ask "
            "for money or OTPs this way."
        ),
        "hi-IN": (
            "यह किसी जाने-पहचाने घोटाले के पैटर्न से मेल खाता है। असली संस्थाएँ इस तरह "
            "पैसे या ओटीपी नहीं माँगतीं।"
        ),
        "bn-IN": (
            "এটি পরিচিত প্রতারণার ধরনের সঙ্গে মেলে। আসল প্রতিষ্ঠান কখনো এভাবে টাকা বা "
            "ওটিপি চায় না।"
        ),
    },
    "AMBER": {
        "en-IN": "This could not be confirmed yet. Pause and verify before you act.",
        "hi-IN": "इसकी अभी पुष्टि नहीं हो सकी। कोई कदम उठाने से पहले रुककर जाँचें।",
        "bn-IN": "এটি এখনো নিশ্চিত করা যায়নি। কিছু করার আগে থেমে যাচাই করুন।",
    },
    "GREEN": {
        "en-IN": (
            "No scam indicators were detected in what you described. Genuine "
            "services never ask for an OTP or UPI PIN, so stay alert anyway."
        ),
        "hi-IN": (
            "आपने जो बताया उसमें घोटाले का कोई संकेत नहीं मिला। असली सेवाएँ कभी ओटीपी "
            "या यूपीआई पिन नहीं माँगतीं, फिर भी सतर्क रहें।"
        ),
        "bn-IN": (
            "আপনি যা বলেছেন তাতে প্রতারণার কোনো সংকেত পাওয়া যায়নি। আসল পরিষেবা কখনো "
            "ওটিপি বা ইউপিআই পিন চায় না, তবুও সতর্ক থাকুন।"
        ),
    },
}

_CONTENT: dict[str, dict] = {
    "en-IN": {
        "title": "KavachVoice — Safety & Relief Note",
        "reassurance": (
            "No need to panic. Let's take a moment and keep your money and "
            "personal information safe."
        ),
        "labels": {
            "what_happened": "What happened",
            "why_risky": "Why this is fake",
            "why_paused": "Why we paused",
            "safety_summary": "Safety summary",
            "next_steps": "Your next steps",
            "helpline": (
                "If money was involved, call the National Cyber Crime Helpline "
                "1930 or visit cybercrime.gov.in."
            ),
            "signature": "— KavachVoice",
        },
        "categories": {
            "digital_arrest": {
                "scam_label": "Digital Arrest Scam",
                "headline": "This looks like a Digital Arrest scam.",
                "explanation": (
                    "No real police, CBI, or customs officer arrests anyone over a "
                    "video call or asks for money to clear your name."
                    "{amount_sentence}"
                ),
                "actions": [
                    "Hang up now. Do not share any personal details.",
                    "Report this call to 1930 immediately.",
                ],
                "spoken": (
                    "This is a digital arrest scam. Hang up now. Do not pay anyone. "
                    "Call 1930."
                ),
                "clarify": (
                    "Are they claiming to be police and asking you to stay on a "
                    "video call?"
                ),
                "why_fake": (
                    "Genuine police or government officers never arrest you over a "
                    "video call or demand money."
                ),
            },
            "electricity_cutoff": {
                "scam_label": "Electricity Bill / Disconnection Scam",
                "headline": "This looks like a fake electricity bill scam.",
                "explanation": (
                    "Electricity boards never demand a small payment on a link or "
                    "threaten to cut your power tonight.{amount_sentence}"
                ),
                "actions": [
                    "Do not click any link or download any app.",
                    "Check your bill only on your official electricity board app or office.",
                ],
                "spoken": (
                    "This is a fake electricity bill scam. Do not click the link. "
                    "Check your bill officially."
                ),
                "clarify": (
                    "Are they asking you to click a link or pay a small amount to "
                    "avoid a power cut?"
                ),
                "why_fake": (
                    "Electricity boards never ask for instant payment on a link or "
                    "threaten to disconnect power at night."
                ),
            },
            "upi_collect_qr": {
                "scam_label": "UPI / QR Payment Scam",
                "headline": "This looks like a UPI or QR code scam.",
                "explanation": (
                    "Receiving money never needs a QR scan or your UPI PIN. "
                    "Entering a PIN only sends money out.{amount_sentence}"
                ),
                "actions": [
                    "Never enter your UPI PIN to receive money.",
                    "Decline the request and report it to your bank.",
                ],
                "spoken": (
                    "This is a UPI scam. You never enter a PIN to receive money. "
                    "Do not scan or share your PIN."
                ),
                "clarify": (
                    "Are they asking you to scan a QR code or enter your UPI PIN to "
                    "get money?"
                ),
                "why_fake": (
                    "You never need a UPI PIN to receive money. A PIN is only used "
                    "to send money."
                ),
            },
            "kyc_sim_block": {
                "scam_label": "KYC / SIM Block Scam",
                "headline": "This looks like a KYC or SIM block scam.",
                "explanation": (
                    "Banks and telecom companies do not block your account over a "
                    "call or ask for KYC details on the phone.{amount_sentence}"
                ),
                "actions": [
                    "Do not share OTP, PAN, or KYC details with anyone.",
                    "Verify by calling your bank's official customer care only.",
                ],
                "spoken": (
                    "This is a KYC or SIM block scam. Do not share any details. Call "
                    "your bank officially."
                ),
                "clarify": (
                    "Are they saying your account or SIM will be blocked unless you "
                    "share KYC details?"
                ),
                "why_fake": (
                    "Banks and telecom companies never block accounts over a call or "
                    "ask for confidential details on the phone."
                ),
            },
            "otp_screenshare": {
                "scam_label": "OTP / Screen-Share Scam",
                "headline": "This looks like an OTP or screen-share scam.",
                "explanation": (
                    "A genuine caller never asks for an OTP or asks you to install "
                    "AnyDesk or share your screen.{amount_sentence}"
                ),
                "actions": [
                    "Do not share any OTP or install remote-access apps.",
                    "Disconnect the call and report it to 1930.",
                ],
                "spoken": (
                    "This is an OTP or screen share scam. Never share OTP. Do not "
                    "install AnyDesk. Hang up."
                ),
                "clarify": (
                    "Are they asking for an OTP or asking you to install AnyDesk or "
                    "share your screen?"
                ),
                "why_fake": (
                    "No genuine company or officer ever asks you for an OTP."
                ),
            },
            "unclear_audio": {
                "scam_label": "Unclear Audio",
                "headline": "I could not clearly understand the call.",
                "explanation": (
                    "The audio was unclear, so I cannot confirm whether this is a "
                    "scam. Please stay cautious."
                ),
                "actions": [
                    "Do not share OTP, PIN, or bank details with anyone.",
                    "Tell me again what was said so I can check it.",
                ],
                "spoken": (
                    "I could not hear clearly. Please do not share any OTP or PIN, "
                    "and tell me what they said."
                ),
                "clarify": (
                    "Are they asking you to send money, click a link, or share an OTP?"
                ),
                "why_fake": (
                    "The audio was unclear and incomplete, so this could not be "
                    "confirmed. Pause and verify before you act."
                ),
            },
            "suspicious_pressure": {
                "scam_label": "Suspicious Pressure",
                "headline": "This call sounds suspicious.",
                "explanation": (
                    "There is pressure or urgency in this call, which is common in "
                    "scams.{amount_sentence}"
                ),
                "actions": [
                    "Do not send money or share details under pressure.",
                    "End the call and call 1930 if you are unsure.",
                ],
                "spoken": (
                    "This call sounds suspicious. Do not send money or share details. "
                    "Call 1930."
                ),
                "clarify": (
                    "Are they pressuring you to send money, click a link, or share an "
                    "OTP?"
                ),
                "why_fake": (
                    "The call used urgency or pressure. Real, legitimate callers never "
                    "rush you into paying or sharing details."
                ),
            },
            "likely_safe": {
                "scam_label": "No Scam Detected",
                "headline": "This looks safe, stay alert.",
                "explanation": (
                    "No clear scam indicators were detected in what you described. "
                    "Still, never share an OTP or UPI PIN with anyone."
                ),
                "actions": [
                    "Stay alert and never share an OTP or UPI PIN.",
                    "If anything feels wrong, call 1930.",
                ],
                "spoken": (
                    "No clear scam signs were detected. Still, never share an OTP or "
                    "UPI PIN with anyone."
                ),
                "clarify": "",
                "why_fake": (
                    "No scam indicators were detected in what you described. Genuine "
                    "services never ask for an OTP or UPI PIN, so stay alert anyway."
                ),
            },
        },
        "report": {
            "not_specified": "Not specified",
            "timestamp_prefix": "Report generated at",
            "category_prefix": "Scam type",
            "amount_prefix": "Amount demanded",
            "caller_prefix": "Caller details",
            "description_prefix": "What the caller said",
            "readback_intro": "Please read this to the 1930 operator:",
            "readback_outro": (
                "Please register my complaint and tell me the next steps."
            ),
            "checklist": [
                "Caller number and relevant screenshots.",
                "Transaction UTR / reference number if money was transferred.",
                "Do not delete SMS or WhatsApp conversations.",
            ],
        },
    },
    "hi-IN": {
        "title": "KavachVoice — सुरक्षा और राहत नोट",
        "reassurance": (
            "घबराने की बिल्कुल ज़रूरत नहीं है। चलिए आराम से अपना पैसा और निजी "
            "जानकारी सुरक्षित रखें।"
        ),
        "labels": {
            "what_happened": "क्या हुआ",
            "why_risky": "यह नकली क्यों है",
            "why_paused": "हमने क्यों रोका",
            "safety_summary": "सुरक्षा सारांश",
            "next_steps": "आपके अगले कदम",
            "helpline": (
                "अगर पैसा गया है, तो राष्ट्रीय साइबर अपराध हेल्पलाइन 1930 पर कॉल करें "
                "या cybercrime.gov.in पर जाएँ।"
            ),
            "signature": "— KavachVoice",
        },
        "categories": {
            "digital_arrest": {
                "scam_label": "डिजिटल अरेस्ट घोटाला",
                "headline": "यह डिजिटल अरेस्ट घोटाला लगता है।",
                "explanation": (
                    "असली पुलिस, सीबीआई या सीमा शुल्क अधिकारी वीडियो कॉल पर गिरफ्तार "
                    "नहीं करते और नाम साफ करने के लिए पैसे नहीं माँगते।{amount_sentence}"
                ),
                "actions": [
                    "अभी कॉल काट दें। कोई निजी जानकारी साझा न करें।",
                    "इस कॉल की शिकायत तुरंत 1930 पर करें।",
                ],
                "spoken": (
                    "यह डिजिटल अरेस्ट घोटाला है। अभी कॉल काटें। किसी को पैसे न दें। "
                    "1930 पर कॉल करें।"
                ),
                "clarify": (
                    "क्या वे खुद को पुलिस बता रहे हैं और वीडियो कॉल पर बने रहने को कह "
                    "रहे हैं?"
                ),
                "why_fake": (
                    "असली पुलिस या सरकारी अधिकारी वीडियो कॉल पर गिरफ्तार नहीं करते और "
                    "पैसे नहीं माँगते।"
                ),
            },
            "electricity_cutoff": {
                "scam_label": "बिजली बिल / कनेक्शन काटने का घोटाला",
                "headline": "यह फर्जी बिजली बिल घोटाला लगता है।",
                "explanation": (
                    "बिजली विभाग कभी लिंक पर छोटा भुगतान नहीं माँगता और आज रात बिजली "
                    "काटने की धमकी नहीं देता।{amount_sentence}"
                ),
                "actions": [
                    "किसी लिंक पर क्लिक न करें और कोई ऐप डाउनलोड न करें।",
                    "अपना बिल सिर्फ आधिकारिक बिजली विभाग ऐप या दफ्तर से जाँचें।",
                ],
                "spoken": (
                    "यह फर्जी बिजली बिल घोटाला है। लिंक पर क्लिक न करें। बिल आधिकारिक "
                    "तरीके से जाँचें।"
                ),
                "clarify": (
                    "क्या वे बिजली कटने से बचने के लिए लिंक खोलने या छोटी रकम भेजने को "
                    "कह रहे हैं?"
                ),
                "why_fake": (
                    "बिजली विभाग कभी लिंक पर तुरंत भुगतान नहीं माँगता और रात में "
                    "कनेक्शन काटने की धमकी नहीं देता।"
                ),
            },
            "upi_collect_qr": {
                "scam_label": "यूपीआई / क्यूआर भुगतान घोटाला",
                "headline": "यह यूपीआई या क्यूआर कोड घोटाला लगता है।",
                "explanation": (
                    "पैसे लेने के लिए क्यूआर स्कैन या यूपीआई पिन कभी नहीं लगता। पिन "
                    "लगाने का मतलब पैसे निकल जाना है।{amount_sentence}"
                ),
                "actions": [
                    "पैसे लेने के लिए कभी यूपीआई पिन न लगाएँ।",
                    "यह रिक्वेस्ट अस्वीकार करें और बैंक को बताएँ।",
                ],
                "spoken": (
                    "यह यूपीआई घोटाला है। पैसे लेने के लिए पिन नहीं लगता। क्यूआर स्कैन "
                    "न करें।"
                ),
                "clarify": (
                    "क्या वे पैसे देने के लिए क्यूआर स्कैन या यूपीआई पिन लगाने को कह रहे "
                    "हैं?"
                ),
                "why_fake": (
                    "पैसे लेने के लिए कभी यूपीआई पिन नहीं लगाना पड़ता। पिन सिर्फ पैसे "
                    "भेजने के लिए होता है।"
                ),
            },
            "kyc_sim_block": {
                "scam_label": "केवाईसी / सिम बंद घोटाला",
                "headline": "यह केवाईसी या सिम बंद करने का घोटाला लगता है।",
                "explanation": (
                    "बैंक और टेलीकॉम कंपनियाँ कॉल पर खाता बंद नहीं करतीं और फोन पर "
                    "केवाईसी नहीं माँगतीं।{amount_sentence}"
                ),
                "actions": [
                    "किसी को ओटीपी, पैन या केवाईसी जानकारी न बताएँ।",
                    "सिर्फ बैंक की आधिकारिक हेल्पलाइन पर जाँच करें।",
                ],
                "spoken": (
                    "यह केवाईसी या सिम बंद घोटाला है। कोई जानकारी न दें। बैंक को "
                    "आधिकारिक रूप से कॉल करें।"
                ),
                "clarify": (
                    "क्या वे केवाईसी बताने पर खाता या सिम बंद करने की बात कह रहे हैं?"
                ),
                "why_fake": (
                    "बैंक या टेलीकॉम कंपनी कॉल पर खाता बंद नहीं करती और फोन पर गोपनीय "
                    "जानकारी नहीं माँगती।"
                ),
            },
            "otp_screenshare": {
                "scam_label": "ओटीपी / स्क्रीन शेयर घोटाला",
                "headline": "यह ओटीपी या स्क्रीन शेयर घोटाला लगता है।",
                "explanation": (
                    "असली कॉल करने वाला कभी ओटीपी नहीं माँगता और AnyDesk जैसा ऐप या "
                    "स्क्रीन शेयर नहीं कहता।{amount_sentence}"
                ),
                "actions": [
                    "कोई ओटीपी न बताएँ और रिमोट ऐप इंस्टॉल न करें।",
                    "कॉल काटें और 1930 पर शिकायत करें।",
                ],
                "spoken": (
                    "यह ओटीपी या स्क्रीन शेयर घोटाला है। ओटीपी न बताएँ। AnyDesk "
                    "इंस्टॉल न करें। कॉल काटें।"
                ),
                "clarify": (
                    "क्या वे ओटीपी माँग रहे हैं या AnyDesk इंस्टॉल करने या स्क्रीन शेयर "
                    "करने को कह रहे हैं?"
                ),
                "why_fake": "कोई भी असली कंपनी या अधिकारी आपसे ओटीपी नहीं माँगता।",
            },
            "unclear_audio": {
                "scam_label": "अस्पष्ट ऑडियो",
                "headline": "मैं कॉल ठीक से समझ नहीं पाया।",
                "explanation": (
                    "ऑडियो साफ नहीं था, इसलिए मैं पक्का नहीं कह सकता कि यह घोटाला है। "
                    "कृपया सतर्क रहें।"
                ),
                "actions": [
                    "ओटीपी, पिन या बैंक जानकारी किसी को न दें।",
                    "कॉल के बारे में दोबारा बताएँ ताकि मैं जाँच सकूँ।",
                ],
                "spoken": (
                    "मैं ठीक से सुन नहीं पाया। कृपया ओटीपी या पिन न बताएँ, और मुझे "
                    "बताएँ उन्होंने क्या कहा।"
                ),
                "clarify": (
                    "क्या वे पैसे भेजने, लिंक खोलने या ओटीपी बताने को कह रहे हैं?"
                ),
                "why_fake": (
                    "ऑडियो अस्पष्ट और अधूरा था, इसलिए इसकी पुष्टि नहीं हो सकी। कोई "
                    "कदम उठाने से पहले रुककर जाँचें।"
                ),
            },
            "suspicious_pressure": {
                "scam_label": "संदिग्ध दबाव",
                "headline": "यह कॉल संदिग्ध लगती है।",
                "explanation": (
                    "इसमें जल्दबाजी या दबाव है, जो घोटालों में आम है।{amount_sentence}"
                ),
                "actions": [
                    "दबाव में कोई पैसा या जानकारी न भेजें।",
                    "कॉल काटें और ज़रूरत पड़े तो 1930 पर कॉल करें।",
                ],
                "spoken": (
                    "यह कॉल संदिग्ध लगती है। पैसे या जानकारी न भेजें। 1930 पर कॉल करें।"
                ),
                "clarify": (
                    "क्या वे पैसे भेजने, लिंक खोलने या ओटीपी बताने के लिए दबाव डाल रहे "
                    "हैं?"
                ),
                "why_fake": (
                    "कॉल में जल्दबाजी या दबाव था। असली और वैध कॉल करने वाले कभी जल्दी "
                    "पैसे या जानकारी नहीं माँगते।"
                ),
            },
            "likely_safe": {
                "scam_label": "कोई धोखाधड़ी नहीं मिली",
                "headline": "यह सुरक्षित लगता है, फिर भी सतर्क रहें।",
                "explanation": (
                    "आपने जो बताया उसमें कोई स्पष्ट घोटाला संकेत नहीं मिला। फिर भी ओटीपी "
                    "या यूपीआई पिन किसी को न बताएँ।"
                ),
                "actions": [
                    "सतर्क रहें और ओटीपी या यूपीआई पिन किसी को न बताएँ।",
                    "कुछ भी गलत लगे तो 1930 पर कॉल करें।",
                ],
                "spoken": (
                    "कोई स्पष्ट घोटाला संकेत नहीं मिला। फिर भी ओटीपी या पिन किसी को न "
                    "बताएँ।"
                ),
                "clarify": "",
                "why_fake": (
                    "आपने जो बताया उसमें घोटाले का कोई संकेत नहीं मिला। असली सेवाएँ कभी "
                    "ओटीपी या यूपीआई पिन नहीं माँगतीं, फिर भी सतर्क रहें।"
                ),
            },
        },
        "report": {
            "not_specified": "उपलब्ध नहीं",
            "timestamp_prefix": "रिपोर्ट बनाई गई",
            "category_prefix": "घोटाले का प्रकार",
            "amount_prefix": "माँगी गई रकम",
            "caller_prefix": "कॉल करने वाले की जानकारी",
            "description_prefix": "कॉल करने वाले ने क्या कहा",
            "readback_intro": "कृपया यह 1930 ऑपरेटर को पढ़कर सुनाएँ:",
            "readback_outro": "कृपया मेरी शिकायत दर्ज करें और अगले कदम बताएँ।",
            "checklist": [
                "कॉल करने वाले का नंबर और ज़रूरी स्क्रीनशॉट।",
                "अगर पैसे गए हैं तो ट्रांजैक्शन यूटीआर / रेफरेंस नंबर।",
                "एसएमएस या व्हाट्सएप चैट डिलीट न करें।",
            ],
        },
    },
    "bn-IN": {
        "title": "KavachVoice — নিরাপত্তা ও স্বস্তির নোট",
        "reassurance": (
            "ভয় পাওয়ার কোনো কারণ নেই। শান্ত হয়ে আপনার টাকা ও ব্যক্তিগত তথ্য "
            "সুরক্ষিত রাখি।"
        ),
        "labels": {
            "what_happened": "কী হয়েছে",
            "why_risky": "এটি ভুয়া কেন",
            "why_paused": "আমরা কেন থামলাম",
            "safety_summary": "নিরাপত্তা সারসংক্ষেপ",
            "next_steps": "আপনার পরবর্তী পদক্ষেপ",
            "helpline": (
                "টাকা গিয়ে থাকলে জাতীয় সাইবার অপরাধ হেল্পলাইন 1930-এ ফোন করুন বা "
                "cybercrime.gov.in দেখুন।"
            ),
            "signature": "— KavachVoice",
        },
        "categories": {
            "digital_arrest": {
                "scam_label": "ডিজিটাল অ্যারেস্ট প্রতারণা",
                "headline": "এটি ডিজিটাল অ্যারেস্ট প্রতারণা বলে মনে হচ্ছে।",
                "explanation": (
                    "সত্যিকারের পুলিশ, সিবিআই বা কাস্টমস অফিসার ভিডিও কলে কাউকে "
                    "গ্রেপ্তার করেন না বা নাম পরিষ্কার করতে টাকা চান না।{amount_sentence}"
                ),
                "actions": [
                    "এখনই কল কেটে দিন। কোনো ব্যক্তিগত তথ্য শেয়ার করবেন না।",
                    "এই কলের কথা সঙ্গে সঙ্গে 1930-এ জানান।",
                ],
                "spoken": (
                    "এটি ডিজিটাল অ্যারেস্ট প্রতারণা। এখনই কল কেটে দিন। কাউকে টাকা দেবেন "
                    "না। 1930-এ ফোন করুন।"
                ),
                "clarify": (
                    "তারা কি নিজেদের পুলিশ বলে ভিডিও কলে থাকতে বলছে?"
                ),
                "why_fake": (
                    "সত্যিকারের পুলিশ বা সরকারি অফিসার ভিডিও কলে গ্রেপ্তার করেন না বা "
                    "টাকা চান না।"
                ),
            },
            "electricity_cutoff": {
                "scam_label": "বিদ্যুৎ বিল / সংযোগ কাটার প্রতারণা",
                "headline": "এটি ভুয়া বিদ্যুৎ বিল প্রতারণা বলে মনে হচ্ছে।",
                "explanation": (
                    "বিদ্যুৎ দপ্তর কখনো লিঙ্কে ছোট টাকা চায় না বা আজ রাতে লাইন কেটে "
                    "দেওয়ার হুমকি দেয় না।{amount_sentence}"
                ),
                "actions": [
                    "কোনো লিঙ্কে ক্লিক করবেন না বা অ্যাপ ডাউনলোড করবেন না।",
                    "আপনার বিল শুধু সরকারি বিদ্যুৎ অ্যাপ বা দপ্তরে দেখুন।",
                ],
                "spoken": (
                    "এটি ভুয়া বিদ্যুৎ বিল প্রতারণা। লিঙ্কে ক্লিক করবেন না। বিল "
                    "সরকারিভাবে দেখুন।"
                ),
                "clarify": (
                    "তারা কি লাইন কাটা এড়াতে লিঙ্ক খুলতে বা ছোট টাকা পাঠাতে বলছে?"
                ),
                "why_fake": (
                    "বিদ্যুৎ দপ্তর কখনো লিঙ্কে তৎক্ষণাৎ টাকা চায় না বা রাতে লাইন কাটার "
                    "হুমকি দেয় না।"
                ),
            },
            "upi_collect_qr": {
                "scam_label": "ইউপিআই / কিউআর প্রতারণা",
                "headline": "এটি ইউপিআই বা কিউআর কোড প্রতারণা বলে মনে হচ্ছে।",
                "explanation": (
                    "টাকা পাওয়ার জন্য কিউআর স্ক্যান বা ইউপিআই পিন কখনো লাগে না। পিন "
                    "দিলে টাকা বেরিয়ে যায়।{amount_sentence}"
                ),
                "actions": [
                    "টাকা পেতে কখনো ইউপিআই পিন দেবেন না।",
                    "রিকোয়েস্ট বাতিল করুন এবং ব্যাংককে জানান।",
                ],
                "spoken": (
                    "এটি ইউপিআই প্রতারণা। টাকা পেতে পিন লাগে না। কিউআর স্ক্যান করবেন না।"
                ),
                "clarify": (
                    "তারা কি টাকা পেতে কিউআর স্ক্যান বা ইউপিআই পিন দিতে বলছে?"
                ),
                "why_fake": (
                    "টাকা পাওয়ার জন্য কখনো ইউপিআই পিন লাগে না। পিন শুধু টাকা পাঠানোর "
                    "জন্য।"
                ),
            },
            "kyc_sim_block": {
                "scam_label": "কেওয়াইসি / সিম বন্ধ প্রতারণা",
                "headline": "এটি কেওয়াইসি বা সিম বন্ধ করার প্রতারণা বলে মনে হচ্ছে।",
                "explanation": (
                    "ব্যাংক ও টেলিকম কোম্পানি ফোনে অ্যাকাউন্ট বন্ধ করে না বা ফোনে "
                    "কেওয়াইসি চায় না।{amount_sentence}"
                ),
                "actions": [
                    "কাউকে ওটিপি, প্যান বা কেওয়াইসি তথ্য দেবেন না।",
                    "শুধু ব্যাংকের সরকারি হেল্পলাইনে যাচাই করুন।",
                ],
                "spoken": (
                    "এটি কেওয়াইসি বা সিম বন্ধ প্রতারণা। কোনো তথ্য দেবেন না। ব্যাংকে "
                    "সরকারিভাবে ফোন করুন।"
                ),
                "clarify": (
                    "তারা কি কেওয়াইসি না দিলে অ্যাকাউন্ট বা সিম বন্ধের কথা বলছে?"
                ),
                "why_fake": (
                    "ব্যাংক বা টেলিকম কোম্পানি ফোনে অ্যাকাউন্ট বন্ধ করে না বা গোপন তথ্য "
                    "চায় না।"
                ),
            },
            "otp_screenshare": {
                "scam_label": "ওটিপি / স্ক্রিন শেয়ার প্রতারণা",
                "headline": "এটি ওটিপি বা স্ক্রিন শেয়ার প্রতারণা বলে মনে হচ্ছে।",
                "explanation": (
                    "সত্যিকারের কেউ ওটিপি চায় না বা AnyDesk ইনস্টল করতে বা স্ক্রিন "
                    "শেয়ার করতে বলে না।{amount_sentence}"
                ),
                "actions": [
                    "কোনো ওটিপি দেবেন না এবং রিমোট অ্যাপ ইনস্টল করবেন না।",
                    "কল কেটে দিন এবং 1930-এ জানান।",
                ],
                "spoken": (
                    "এটি ওটিপি বা স্ক্রিন শেয়ার প্রতারণা। ওটিপি দেবেন না। AnyDesk "
                    "ইনস্টল করবেন না। কল কেটে দিন।"
                ),
                "clarify": (
                    "তারা কি ওটিপি চাইছে বা AnyDesk ইনস্টল করতে বা স্ক্রিন শেয়ার করতে "
                    "বলছে?"
                ),
                "why_fake": "কোনো আসল কোম্পানি বা অফিসার আপনার কাছে ওটিপি চায় না।",
            },
            "unclear_audio": {
                "scam_label": "অস্পষ্ট অডিও",
                "headline": "আমি কলটি পরিষ্কার বুঝতে পারিনি।",
                "explanation": (
                    "অডিও পরিষ্কার ছিল না, তাই এটি প্রতারণা কি না নিশ্চিত বলতে পারছি "
                    "না। সতর্ক থাকুন।"
                ),
                "actions": [
                    "ওটিপি, পিন বা ব্যাংকের তথ্য কাউকে দেবেন না।",
                    "কলের কথা আবার বলুন যাতে আমি যাচাই করতে পারি।",
                ],
                "spoken": (
                    "আমি পরিষ্কার শুনতে পাইনি। ওটিপি বা পিন দেবেন না, এবং তারা কী বলেছে "
                    "তা বলুন।"
                ),
                "clarify": "তারা কি টাকা পাঠাতে, লিঙ্ক খুলতে বা ওটিপি দিতে বলছে?",
                "why_fake": (
                    "অডিও অস্পষ্ট ও অসম্পূর্ণ ছিল, তাই এটি নিশ্চিত করা যায়নি। কিছু "
                    "করার আগে থেমে যাচাই করুন।"
                ),
            },
            "suspicious_pressure": {
                "scam_label": "সন্দেহজনক চাপ",
                "headline": "এই কলটি সন্দেহজনক মনে হচ্ছে।",
                "explanation": (
                    "এতে তাড়াহুড়ো বা চাপ আছে, যা প্রতারণায় সাধারণ।{amount_sentence}"
                ),
                "actions": [
                    "চাপে কোনো টাকা বা তথ্য পাঠাবেন না।",
                    "কল কেটে দিন এবং দরকার হলে 1930-এ ফোন করুন।",
                ],
                "spoken": (
                    "এই কলটি সন্দেহজনক। টাকা বা তথ্য পাঠাবেন না। 1930-এ ফোন করুন।"
                ),
                "clarify": (
                    "তারা কি টাকা পাঠাতে, লিঙ্ক খুলতে বা ওটিপি দিতে চাপ দিচ্ছে?"
                ),
                "why_fake": (
                    "কলে তাড়াহুড়ো বা চাপ ছিল। আসল ও বৈধ কলকারী কখনো তাড়াহুড়ো করে "
                    "টাকা বা তথ্য চান না।"
                ),
            },
            "likely_safe": {
                "scam_label": "কোনো প্রতারণা পাওয়া যায়নি",
                "headline": "এটি নিরাপদ মনে হচ্ছে, তবুও সতর্ক থাকুন।",
                "explanation": (
                    "আপনি যা বলেছেন তাতে কোনো স্পষ্ট প্রতারণার সংকেত পাওয়া যায়নি। "
                    "তবুও ওটিপি বা ইউপিআই পিন কাউকে দেবেন না।"
                ),
                "actions": [
                    "সতর্ক থাকুন এবং ওটিপি বা ইউপিআই পিন কাউকে দেবেন না।",
                    "কিছু ভুল মনে হলে 1930-এ ফোন করুন।",
                ],
                "spoken": (
                    "কোনো স্পষ্ট প্রতারণার সংকেত পাওয়া যায়নি। তবুও ওটিপি বা পিন কাউকে "
                    "দেবেন না।"
                ),
                "clarify": "",
                "why_fake": (
                    "আপনি যা বলেছেন তাতে প্রতারণার কোনো সংকেত পাওয়া যায়নি। আসল পরিষেবা "
                    "কখনো ওটিপি বা ইউপিআই পিন চায় না, তবুও সতর্ক থাকুন।"
                ),
            },
        },
        "report": {
            "not_specified": "উপলব্ধ নয়",
            "timestamp_prefix": "রিপোর্ট তৈরি হয়েছে",
            "category_prefix": "প্রতারণার ধরন",
            "amount_prefix": "দাবি করা টাকা",
            "caller_prefix": "কলকারীর তথ্য",
            "description_prefix": "কলকারী কী বলেছে",
            "readback_intro": "অনুগ্রহ করে এটি 1930 অপারেটরকে পড়ে শোনান:",
            "readback_outro": "অনুগ্রহ করে আমার অভিযোগ নথিভুক্ত করুন ও পরবর্তী পদক্ষেপ বলুন।",
            "checklist": [
                "কলকারীর নম্বর ও প্রয়োজনীয় স্ক্রিনশট।",
                "টাকা গিয়ে থাকলে ট্রানজ্যাকশন ইউটিআর / রেফারেন্স নম্বর।",
                "এসএমএস বা হোয়াটসঅ্যাপ চ্যাট ডিলিট করবেন না।",
            ],
        },
    },
}


def _lang_pack(lang: str) -> dict:
    return _CONTENT.get(lang, _CONTENT["en-IN"])


def _category_pack(lang: str, category: str) -> Optional[dict]:
    return _lang_pack(lang)["categories"].get(category)


def _squash(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def build_verdict_copy(
    scam_category: str,
    risk_level: str,
    lang: str,
    extracted_amount: Optional[str],
) -> dict:
    """Compose the localized verdict copy for a classification result."""
    entry = _category_pack(lang, scam_category) or _lang_pack(lang)["categories"][
        "unclear_audio"
    ]

    amount_sentence = ""
    if extracted_amount and "{amount_sentence}" in entry["explanation"]:
        amount_sentence = _AMOUNT_SENTENCE.get(lang, _AMOUNT_SENTENCE["en-IN"]).format(
            amount=extracted_amount
        )

    explanation = _squash(
        entry["explanation"].format(amount_sentence=amount_sentence)
    )
    clarify = entry.get("clarify") or None

    return {
        "scam_label": entry["scam_label"],
        "headline": entry["headline"],
        "explanation": explanation,
        "action_steps": list(entry["actions"]),
        "spoken_reply": entry["spoken"],
        "clarification_question": clarify,
    }


def build_whatsapp_relief(
    scam_category: str,
    scam_label: str,
    risk_level: str,
    lang: str,
    explanation: str,
    action_steps: list[str],
    family_name: Optional[str] = None,
    family_phone: Optional[str] = None,
) -> WhatsAppReliefPayload:
    """Compose a localized, URL-encoded, ready-to-share relief note."""
    pack = _lang_pack(lang)
    labels = pack["labels"]
    entry = _category_pack(lang, scam_category) or {}
    why_fake = (entry.get("why_fake") or "").strip()
    if not why_fake:
        # Guarantee a non-empty rationale for every risk level and language.
        fallback_pack = _RISK_WHY_FALLBACK.get(risk_level, _RISK_WHY_FALLBACK["GREEN"])
        why_fake = fallback_pack.get(lang, fallback_pack["en-IN"])
    title = pack["title"]
    reassurance = pack["reassurance"]
    reason_label = labels.get(
        _REASON_LABEL_KEY.get(risk_level, "why_risky"), labels["why_risky"]
    )

    lines = [
        f"🛡️ {title}",
        "",
        reassurance,
        "",
        f"{labels['what_happened']}: {scam_label}",
        f"{reason_label}: {why_fake}",
    ]
    if explanation:
        lines.append(explanation)
    lines.append("")
    lines.append(f"{labels['next_steps']}:")
    for index, step in enumerate(action_steps, start=1):
        lines.append(f"{index}. {step}")
    lines.append("")
    lines.append(labels["helpline"])
    lines.append("")
    lines.append(labels["signature"])

    message = "\n".join(lines).strip()

    family_message = message
    if family_name:
        intro = _FAMILY_INTRO.get(lang, _FAMILY_INTRO["en-IN"]).format(
            name=family_name
        )
        family_message = f"{intro}\n\n{message}"

    wa_self_url = build_wa_url(None, message)
    family_digits = to_wa_digits(family_phone) if family_phone else None
    wa_family_url = build_wa_url(family_digits, family_message)

    return WhatsAppReliefPayload(
        title=title,
        reassurance_line=reassurance,
        scam_type=scam_label,
        why_fake=why_fake,
        action_steps=list(action_steps),
        formatted_message=message,
        wa_self_url=wa_self_url,
        wa_family_url=wa_family_url,
    )


def _ist_timestamp() -> str:
    try:
        from zoneinfo import ZoneInfo

        tz = ZoneInfo("Asia/Kolkata")
    except Exception:  # pragma: no cover - only if tzdata is unavailable
        tz = timezone(timedelta(hours=5, minutes=30))
    now = datetime.now(tz)
    return now.strftime("%d %B %Y, %I:%M %p IST")


def build_1930_report(req: Report1930Request) -> Report1930Response:
    """Compose a read-aloud 1930 reporting script from supplied incident info."""
    lang = req.language or "en-IN"
    pack = _lang_pack(lang)
    report = pack["report"]

    entry = _category_pack(lang, req.scam_category)
    category_label = (
        entry["scam_label"] if entry else (req.scam_label or req.scam_category)
    )

    amount_display = (req.demanded_amount or "").strip() or report["not_specified"]
    caller_display = (req.caller_info or "").strip() or report["not_specified"]
    transcript_display = _squash(req.transcript)
    timestamp = _ist_timestamp()

    incident_summary = "\n".join(
        [
            f"{report['timestamp_prefix']}: {timestamp}",
            f"{report['category_prefix']}: {category_label}",
            f"{report['amount_prefix']}: {amount_display}",
            f"{report['caller_prefix']}: {caller_display}",
            f"{report['description_prefix']}: {transcript_display}",
        ]
    )

    spoken_readback_script = "\n".join(
        [
            report["readback_intro"],
            f"{report['category_prefix']}: {category_label}",
            f"{report['amount_prefix']}: {amount_display}",
            f"{report['caller_prefix']}: {caller_display}",
            report["readback_outro"],
        ]
    )

    return Report1930Response(
        incident_timestamp_ist=timestamp,
        scam_category_label=category_label,
        demanded_amount=amount_display,
        incident_summary=incident_summary,
        spoken_readback_script=spoken_readback_script,
        checklist=list(report["checklist"]),
    )
