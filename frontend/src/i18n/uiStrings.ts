/**
 * Active UI localization dictionary.
 *
 * This localizes ONLY the interface chrome (labels, buttons, headings) so the
 * whole experience speaks the user's chosen language. Scam classification and
 * verdict content are produced by the backend and are deliberately kept
 * separate from these strings.
 *
 * Active language rule (resolved by AppShell):
 *   hi-IN -> Hindi, bn-IN -> Bengali, en-IN -> English,
 *   auto  -> the verdict's detected language when a verdict is shown,
 *            otherwise "en-IN".
 */

import type { LanguageCode, ResolvedLanguage, RiskLevel } from "../types/shield";

export interface UiStrings {
  // Header
  statusReady: string;
  statusConnecting: string;
  statusReconnecting: string;
  family: string;
  familyAriaEmpty: string;
  familyAriaSaved: (name: string) => string;
  sound: string;
  soundMuteAria: string;
  soundUnmuteAria: string;

  // Mode toggle
  modeDescribe: string;
  modeLive: string;
  modeGroupAria: string;

  // Hero / mic stage
  heroTitle: string;
  heroSubtitle: string;
  heroTitleLive: string;
  heroSubtitleLive: string;
  livePrivacyNote: string;
  liveEyebrow: string;
  tapAndSpeak: string;
  tapToListen: string;
  listeningTapToCheck: string;
  simulateLiveScamCall: string;
  micAriaDescribe: string;
  micAriaListen: string;
  manualLink: string;
  manualLabel: string;
  manualPlaceholder: string;
  manualEmptyError: string;
  checkThis: string;
  micActive: string;
  whatWeHear: string;
  speakNow: string;
  startingCall: string;
  simulatedInProgress: string;
  listeningSpeakerphone: string;
  stopSimulation: string;
  stopAndCheck: string;
  analyzingMessage: string;
  warningWords: string;
  simDisclaimer: string;
  liveMicNote: string;

  // Active offline shields
  offlineHeading: string;
  protections: readonly string[];

  // Demo drawer
  demoTitle: string;
  demoBadge: string;
  demoIntro: string;
  languageNames: Record<"auto" | "en-IN" | "hi-IN" | "bn-IN", string>;

  // Recent relief notes
  recentTitle: (count: number) => string;
  recentIntro: string;
  recentView: string;
  recentHide: string;
  recentCopy: string;
  recentCopied: string;
  recentClear: string;
  recentOpenWhatsApp: string;

  // Shared risk eyebrows / tags
  riskLabels: Record<RiskLevel, string>;

  // Verdict card
  amountPrefix: string;
  replayVoiceGuidance: string;
  stopSpeaking: string;
  speakNextStep: string;
  speakNextStepHint: string;
  whatToDoNow: string;
  whySuspicious: string;
  needMoreDetail: string;
  answerByVoice: string;
  answerListening: string;
  trustOffline: string;
  trustHybrid: string;
  checkAnother: string;
  ttsUnavailable: string;
  hangUpNow: string;

  // WhatsApp relief card
  reliefTypeLabel: Record<RiskLevel, string>;
  reliefReasonLabel: Record<RiskLevel, string>;
  reliefViewFull: string;
  reliefSendToMy: string;
  reliefAlertName: (name: string) => string;
  reliefAddFamily: string;
  reliefCopyNote: string;
  reliefCopied: string;
  reliefCloudPush: string;
  reliefSending: string;
  reliefOpensNote: string;
  reliefCopyFailed: string;
  reliefKeyNotSet: string;
  reliefSentAuto: string;
  reliefPushError: string;

  // 1930 report
  reportButton: string;
  reportModalTitle: string;
  reportModalSubtitle: string;
  reportCall: string;
  reportPrepareNote: string;
  reportLoading: string;
  reportErrorTitle: string;
  reportTryAgain: string;
  reportScriptTimestamp: string;
  reportCategory: string;
  reportAmount: string;
  reportSummaryTitle: string;
  reportReadbackTitle: string;
  reportReadAloud: string;
  reportStopReading: string;
  reportCopySummary: string;
  reportCopied: string;
  reportTtsUnavailable: string;
  reportMuted: string;
  reportCopyFailed: string;
  reportChecklistTitle: string;

  // Fallback cards
  fallbackHeading: string;
  fallbackCards: readonly { title: string; description: string }[];

  // Trusted family drawer
  familyTitle: string;
  familySubtitle: string;
  familySavedPrefix: string;
  familyNameLabel: string;
  familyNamePlaceholder: string;
  familyPhoneLabel: string;
  familyPhonePlaceholder: string;
  familyPhoneHint: string;
  familySave: string;
  familyUpdate: string;
  familyClear: string;
  familyPrivacy: string;

  // AppShell chrome & status
  analysisErrorTitle: string;
  tryAgain: string;
  retryDefault: string;
  liveMsgListening: string;
  liveMsgSimulating: string;
  liveMsgLive: string;
  liveMsgAnalyzing: string;
  footerOffline: string;
  footerGemini: string;
  footerWhatsApp: string;
  statusReadyShort: string;
  statusNotReady: string;
  statusChecking: string;
  statusUnavailable: string;
  statusLive: string;
  statusKeyNotSet: string;
  translating: string;
  translateFailed: string;

  // Hands-free voice commands
  cmdListening: string;
  cmdHeardPrefix: string;
  cmdArrow: string;
  cmdOpened1930: string;
  cmdFamilyOpened: string;
  cmdFamilyMissing: string;
  cmdWhatsAppOpened: string;
  cmdWhatsAppBlocked: string;
  cmdWhatsAppTapToOpen: string;
  cmdReplay: string;
  cmdNewCheck: string;
  cmdGreenNoReport: string;
  cmdUnrecognized: string;
  cmdNotSupported: string;
}

const EN: UiStrings = {
  statusReady: "Shield Ready",
  statusConnecting: "Connecting…",
  statusReconnecting: "Reconnecting",
  family: "Family",
  familyAriaEmpty: "Add a trusted family contact",
  familyAriaSaved: (name) => `Trusted family: ${name}. Tap to edit.`,
  sound: "Sound",
  soundMuteAria: "Mute spoken guidance",
  soundUnmuteAria: "Turn on spoken guidance",

  modeDescribe: "Describe Call",
  modeLive: "Speakerphone Live",
  modeGroupAria: "How do you want to check the call?",

  heroTitle: "Suspicious call or payment link?",
  heroSubtitle: "Tap once and tell me what they are saying.",
  heroTitleLive: "Is this call a scam?",
  heroSubtitleLive:
    "Put the suspicious call on speakerphone and tap Listen. KavachVoice listens for threat words while the call is audible.",
  livePrivacyNote:
    "KavachVoice uses your microphone to hear the speakerphone. It does not access or record your phone call directly.",
  liveEyebrow: "LIVE SPEAKERPHONE WATCH",
  tapAndSpeak: "Tap & Speak",
  tapToListen: "Tap to Listen",
  listeningTapToCheck: "Listening… Tap to Check",
  simulateLiveScamCall: "Simulate Live Scam Call",
  micAriaDescribe: "Tap and speak to describe the suspicious call or message",
  micAriaListen: "Start listening to the speakerphone call",
  manualLink: "Can't speak right now? Type or paste text",
  manualLabel: "Type or paste what they said",
  manualPlaceholder:
    "Example: They said my electricity will be cut unless I pay ₹10 now.",
  manualEmptyError: "Please type or paste something first.",
  checkThis: "Check this",
  micActive: "The microphone is active.",
  whatWeHear: "What we are hearing",
  speakNow: "Speak now…",
  startingCall: "Starting the call…",
  simulatedInProgress: "Simulated call in progress",
  listeningSpeakerphone: "Listening on speakerphone…",
  stopSimulation: "Stop Simulation",
  stopAndCheck: "Stop & Check Now",
  analyzingMessage: "Checking against known Indian scam patterns…",
  warningWords: "Warning words heard so far",
  simDisclaimer:
    "This is a simulated call for testing. It uses a test transcript instead of a real microphone.",
  liveMicNote:
    "The microphone is active. KavachVoice hears your phone on speakerphone. It does not access your call directly.",

  offlineHeading: "Active Offline Shields • Zero Keys Needed",
  protections: [
    "Digital Arrest / CBI",
    "Electricity ₹10 Link",
    "UPI / QR Trap",
    "KYC / SIM Block",
    "OTP / Screen-Share",
  ],

  demoTitle: "Demo Scenarios",
  demoBadge: "5 Scenarios",
  demoIntro:
    "Each scenario is checked by the real engine, so what you see is the actual result.",
  languageNames: {
    auto: "Auto detect",
    "en-IN": "English",
    "hi-IN": "हिंदी",
    "bn-IN": "বাংলা",
  },

  recentTitle: (count) => `Recent Safety & Relief Notes (${count})`,
  recentIntro:
    "Saved on this device. These are previously generated notes, not new checks.",
  recentView: "View saved note",
  recentHide: "Hide note",
  recentCopy: "Copy",
  recentCopied: "Copied",
  recentClear: "Clear recent notes",
  recentOpenWhatsApp: "Open in WhatsApp",

  riskLabels: {
    RED: "SCAM ALERT",
    AMBER: "PAUSE & VERIFY",
    GREEN: "SAFETY CHECK",
  },

  amountPrefix: "Amount:",
  replayVoiceGuidance: "Replay Voice Guidance",
  stopSpeaking: "Stop Speaking",
  speakNextStep: "Speak Next Step",
  speakNextStepHint:
    "Say 'Alert family', 'WhatsApp', '1930 report', 'Replay', or 'Check another'.",
  whatToDoNow: "What to do now",
  whySuspicious: "Why this looks suspicious",
  needMoreDetail: "I need one more detail",
  answerByVoice: "Answer by Voice",
  answerListening: "Listening…",
  trustOffline: "Offline Shield Verified",
  trustHybrid: "Offline Shield + Gemini AI",
  checkAnother: "Check Another Call or Message",
  ttsUnavailable:
    "Spoken playback is not available in this browser. The full written guidance is shown below.",
  hangUpNow: "HANG UP NOW — LIVE SCAM DETECTED",

  reliefTypeLabel: {
    RED: "Scam Pattern",
    AMBER: "Safety Hold",
    GREEN: "Check Result",
  },
  reliefReasonLabel: {
    RED: "Why this is fake",
    AMBER: "Why we paused",
    GREEN: "Safety Summary",
  },
  reliefViewFull: "View full WhatsApp text",
  reliefSendToMy: "Send Relief Note to My WhatsApp",
  reliefAlertName: (name) => `Alert ${name} on WhatsApp`,
  reliefAddFamily: "Add family number for 1-tap alert",
  reliefCopyNote: "Copy Note",
  reliefCopied: "Copied",
  reliefCloudPush: "Cloud Auto-Push",
  reliefSending: "Sending…",
  reliefOpensNote:
    "Opens WhatsApp with the message ready for you to review and send.",
  reliefCopyFailed:
    "Could not copy automatically. Press and hold the text above to copy it.",
  reliefKeyNotSet:
    "WhatsApp Cloud API key not set — use the 1-tap WhatsApp buttons above.",
  reliefSentAuto: "Sent automatically via WhatsApp Cloud.",
  reliefPushError:
    "Automatic WhatsApp sending is unavailable right now. You can still open WhatsApp with the prepared message.",

  reportButton: "Prepare 1930 Cybercrime Helpline Script",
  reportModalTitle: "1930 Cyber Crime Helpline",
  reportModalSubtitle: "Prepare a script you can read to the operator.",
  reportCall: "Call 1930",
  reportPrepareNote:
    "Preparing this script does not contact the helpline and does not submit a government complaint. You still need to call 1930 yourself.",
  reportLoading: "Preparing your 1930 script…",
  reportErrorTitle: "We could not prepare your 1930 script.",
  reportTryAgain: "Try again",
  reportScriptTimestamp: "Script prepared (IST) — not the time of the call",
  reportCategory: "Scam category",
  reportAmount: "Demanded amount",
  reportSummaryTitle: "Incident summary",
  reportReadbackTitle: "What the operator will hear",
  reportReadAloud: "Read Script Aloud",
  reportStopReading: "Stop Reading",
  reportCopySummary: "Copy 1930 Summary",
  reportCopied: "Copied",
  reportTtsUnavailable:
    "Spoken playback is not available in this browser. You can read the script above.",
  reportMuted: "Spoken guidance is muted. Turn sound on to hear the script.",
  reportCopyFailed:
    "Could not copy automatically. Press and hold the summary above to copy it.",
  reportChecklistTitle: "Have this ready when you call",

  fallbackHeading: "Having trouble with voice? Tap what they are asking for:",
  fallbackCards: [
    {
      title: "Police / Threat Call",
      description: "Digital arrest, CBI, courier parcel, or jail threat",
    },
    {
      title: "Payment / Link / Bill",
      description: "Electricity cut, ₹10 link, QR scan, or UPI collect",
    },
    {
      title: "OTP / KYC / Bank",
      description: "Bank account block, SIM block, OTP, or AnyDesk",
    },
  ],

  familyTitle: "Trusted Family",
  familySubtitle:
    "Add one trusted person so you can forward a relief note with a single tap.",
  familySavedPrefix: "Saved:",
  familyNameLabel: "Name",
  familyNamePlaceholder: "Son, Daughter, Rohan…",
  familyPhoneLabel: "WhatsApp Mobile Number",
  familyPhonePlaceholder: "9876543210",
  familyPhoneHint: "A valid 10-digit Indian mobile number. You can include +91.",
  familySave: "Save contact",
  familyUpdate: "Update contact",
  familyClear: "Clear contact",
  familyPrivacy: "Saved only on this device. Never uploaded to any server.",

  analysisErrorTitle: "We couldn't check that just now.",
  tryAgain: "Try again",
  retryDefault:
    "We couldn't hear anything clearly. Please try again, type what they said, or pick a category below.",
  liveMsgListening: "Listening. Describe the suspicious call or message.",
  liveMsgSimulating: "Simulated call in progress.",
  liveMsgLive: "Listening on speakerphone for threat words.",
  liveMsgAnalyzing: "Checking the message against known scam patterns.",
  footerOffline: "Offline Shield:",
  footerGemini: "Gemini AI:",
  footerWhatsApp: "WhatsApp Push:",
  statusReadyShort: "Ready",
  statusNotReady: "Not ready",
  statusChecking: "Checking",
  statusUnavailable: "Unavailable",
  statusLive: "Live",
  statusKeyNotSet: "key not set",
  translating: "Re-translating this verdict…",
  translateFailed: "Could not re-translate. Showing the previous verdict.",

  cmdListening: "Listening for your command…",
  cmdHeardPrefix: "Heard:",
  cmdArrow: "→",
  cmdOpened1930: "Opening the 1930 script",
  cmdFamilyOpened: "Alerting your family on WhatsApp",
  cmdFamilyMissing: "Opening the Trusted Family panel",
  cmdWhatsAppOpened: "Opening your WhatsApp note",
  cmdWhatsAppBlocked: "Your browser blocked the tab — tap to open WhatsApp",
  cmdWhatsAppTapToOpen: "Tap to open your WhatsApp note",
  cmdReplay: "Replaying the voice guidance",
  cmdNewCheck: "Starting a new check",
  cmdGreenNoReport:
    "This check looks safe, so no 1930 report is needed. Stay alert.",
  cmdUnrecognized:
    "I didn't catch a command. Try 'Alert family', 'WhatsApp', '1930 report', 'Replay', or 'Check another'.",
  cmdNotSupported:
    "Voice commands need microphone support, which this browser does not provide.",
};

const HI: UiStrings = {
  statusReady: "कवच तैयार",
  statusConnecting: "कनेक्ट हो रहा है…",
  statusReconnecting: "फिर से जुड़ रहा है",
  family: "परिवार",
  familyAriaEmpty: "भरोसेमंद परिवार का संपर्क जोड़ें",
  familyAriaSaved: (name) => `भरोसेमंद परिवार: ${name}। बदलने के लिए टैप करें।`,
  sound: "आवाज़",
  soundMuteAria: "बोली जाने वाली सलाह बंद करें",
  soundUnmuteAria: "बोली जाने वाली सलाह चालू करें",

  modeDescribe: "कॉल बताएँ",
  modeLive: "स्पीकरफोन लाइव",
  modeGroupAria: "आप कॉल की जाँच कैसे करना चाहते हैं?",

  heroTitle: "संदिग्ध कॉल या भुगतान लिंक?",
  heroSubtitle: "एक बार टैप करें और बताएँ वे क्या कह रहे हैं।",
  heroTitleLive: "क्या यह कॉल घोटाला है?",
  heroSubtitleLive:
    "संदिग्ध कॉल को स्पीकरफोन पर रखें और सुनें दबाएँ। KavachVoice कॉल के दौरान खतरे के शब्द सुनता है।",
  livePrivacyNote:
    "KavachVoice स्पीकरफोन सुनने के लिए आपके माइक्रोफ़ोन का उपयोग करता है। यह आपकी कॉल को सीधे एक्सेस या रिकॉर्ड नहीं करता।",
  liveEyebrow: "लाइव स्पीकरफोन निगरानी",
  tapAndSpeak: "टैप करें और बोलें",
  tapToListen: "सुनने के लिए टैप करें",
  listeningTapToCheck: "सुन रहा है… जाँच के लिए टैप करें",
  simulateLiveScamCall: "लाइव घोटाला कॉल दिखाएँ",
  micAriaDescribe: "संदिग्ध कॉल या संदेश बताने के लिए टैप करके बोलें",
  micAriaListen: "स्पीकरफोन कॉल सुनना शुरू करें",
  manualLink: "अभी बोल नहीं सकते? टाइप करें या टेक्स्ट पेस्ट करें",
  manualLabel: "उन्होंने जो कहा वह टाइप या पेस्ट करें",
  manualPlaceholder: "उदाहरण: उन्होंने कहा बिजली कट जाएगी अगर मैं ₹10 अभी नहीं भरूँ।",
  manualEmptyError: "कृपया पहले कुछ टाइप या पेस्ट करें।",
  checkThis: "इसकी जाँच करें",
  micActive: "माइक्रोफ़ोन चालू है।",
  whatWeHear: "हम क्या सुन रहे हैं",
  speakNow: "अब बोलें…",
  startingCall: "कॉल शुरू हो रही है…",
  simulatedInProgress: "नकली कॉल चल रही है",
  listeningSpeakerphone: "स्पीकरफोन पर सुन रहा है…",
  stopSimulation: "सिमुलेशन रोकें",
  stopAndCheck: "रोकें और जाँचें",
  analyzingMessage: "जाने-पहचाने भारतीय घोटाले पैटर्न से जाँच रहा है…",
  warningWords: "अब तक सुने गए चेतावनी शब्द",
  simDisclaimer:
    "यह परीक्षण के लिए एक नकली कॉल है। यह असली माइक्रोफ़ोन की जगह एक टेस्ट ट्रांसक्रिप्ट उपयोग करती है।",
  liveMicNote:
    "माइक्रोफ़ोन चालू है। KavachVoice आपके फोन को स्पीकरफोन पर सुनता है। यह आपकी कॉल को सीधे एक्सेस नहीं करता।",

  offlineHeading: "सक्रिय ऑफ़लाइन कवच • कोई की ज़रूरत नहीं",
  protections: [
    "डिजिटल अरेस्ट / सीबीआई",
    "बिजली ₹10 लिंक",
    "यूपीआई / क्यूआर जाल",
    "केवाईसी / सिम बंद",
    "ओटीपी / स्क्रीन शेयर",
  ],

  demoTitle: "डेमो परिदृश्य",
  demoBadge: "5 परिदृश्य",
  demoIntro: "हर परिदृश्य असली इंजन से जाँचा जाता है, इसलिए जो दिखता है वह असली नतीजा है।",
  languageNames: {
    auto: "स्वतः पहचान",
    "en-IN": "English",
    "hi-IN": "हिंदी",
    "bn-IN": "বাংলা",
  },

  recentTitle: (count) => `हाल के सुरक्षा और राहत नोट्स (${count})`,
  recentIntro:
    "इस डिवाइस पर सहेजे गए। ये पहले बनाए गए नोट्स हैं, नई जाँच नहीं।",
  recentView: "सहेजा नोट देखें",
  recentHide: "नोट छिपाएँ",
  recentCopy: "कॉपी",
  recentCopied: "कॉपी हो गया",
  recentClear: "हाल के नोट्स साफ़ करें",
  recentOpenWhatsApp: "व्हाट्सएप में खोलें",

  riskLabels: {
    RED: "घोटाले की चेतावनी",
    AMBER: "रुकें और जाँचें",
    GREEN: "सुरक्षा जाँच",
  },

  amountPrefix: "रकम:",
  replayVoiceGuidance: "आवाज़ मार्गदर्शन दोबारा चलाएँ",
  stopSpeaking: "बोलना बंद करें",
  speakNextStep: "अगला कदम बोलें",
  speakNextStepHint:
    "कहें 'परिवार', 'व्हाट्सएप', '1930 रिपोर्ट', 'दोबारा', या 'नया'।",
  whatToDoNow: "अब क्या करें",
  whySuspicious: "यह संदिग्ध क्यों लगता है",
  needMoreDetail: "मुझे एक और जानकारी चाहिए",
  answerByVoice: "आवाज़ से जवाब दें",
  answerListening: "सुन रहा है…",
  trustOffline: "ऑफ़लाइन कवच सत्यापित",
  trustHybrid: "ऑफ़लाइन कवच + Gemini AI",
  checkAnother: "दूसरी कॉल या संदेश जाँचें",
  ttsUnavailable:
    "इस ब्राउज़र में बोलकर सुनाना उपलब्ध नहीं है। पूरा लिखित मार्गदर्शन नीचे दिखाया गया है।",
  hangUpNow: "अभी कॉल काटें — लाइव घोटाला पकड़ा गया",

  reliefTypeLabel: {
    RED: "घोटाले का पैटर्न",
    AMBER: "सुरक्षा रोक",
    GREEN: "जाँच का नतीजा",
  },
  reliefReasonLabel: {
    RED: "यह नकली क्यों है",
    AMBER: "हमने क्यों रोका",
    GREEN: "सुरक्षा सारांश",
  },
  reliefViewFull: "पूरा व्हाट्सएप टेक्स्ट देखें",
  reliefSendToMy: "मेरे व्हाट्सएप पर राहत नोट भेजें",
  reliefAlertName: (name) => `${name} को व्हाट्सएप पर सचेत करें`,
  reliefAddFamily: "1-टैप अलर्ट के लिए परिवार का नंबर जोड़ें",
  reliefCopyNote: "नोट कॉपी करें",
  reliefCopied: "कॉपी हो गया",
  reliefCloudPush: "क्लाउड ऑटो-पुश",
  reliefSending: "भेज रहा है…",
  reliefOpensNote:
    "व्हाट्सएप खुलता है जिसमें संदेश समीक्षा और भेजने के लिए तैयार रहता है।",
  reliefCopyFailed:
    "स्वतः कॉपी नहीं हो सका। कॉपी करने के लिए ऊपर के टेक्स्ट को दबाकर रखें।",
  reliefKeyNotSet:
    "व्हाट्सएप क्लाउड API की सेट नहीं है — ऊपर के 1-टैप व्हाट्सएप बटन उपयोग करें।",
  reliefSentAuto: "व्हाट्सएप क्लाउड से स्वतः भेज दिया गया।",
  reliefPushError:
    "अभी स्वतः व्हाट्सएप भेजना उपलब्ध नहीं है। आप तैयार संदेश के साथ व्हाट्सएप खोल सकते हैं।",

  reportButton: "1930 साइबर हेल्पलाइन स्क्रिप्ट तैयार करें",
  reportModalTitle: "1930 साइबर अपराध हेल्पलाइन",
  reportModalSubtitle: "ऑपरेटर को पढ़ने के लिए एक स्क्रिप्ट तैयार करें।",
  reportCall: "1930 पर कॉल करें",
  reportPrepareNote:
    "यह स्क्रिप्ट तैयार करने से हेल्पलाइन पर संपर्क नहीं होता और कोई सरकारी शिकायत दर्ज नहीं होती। आपको स्वयं 1930 पर कॉल करना होगा।",
  reportLoading: "आपकी 1930 स्क्रिप्ट तैयार हो रही है…",
  reportErrorTitle: "हम आपकी 1930 स्क्रिप्ट तैयार नहीं कर सके।",
  reportTryAgain: "फिर कोशिश करें",
  reportScriptTimestamp: "स्क्रिप्ट तैयार (IST) — कॉल का समय नहीं",
  reportCategory: "घोटाले का प्रकार",
  reportAmount: "माँगी गई रकम",
  reportSummaryTitle: "घटना का सारांश",
  reportReadbackTitle: "ऑपरेटर क्या सुनेगा",
  reportReadAloud: "स्क्रिप्ट पढ़कर सुनाएँ",
  reportStopReading: "पढ़ना बंद करें",
  reportCopySummary: "1930 सारांश कॉपी करें",
  reportCopied: "कॉपी हो गया",
  reportTtsUnavailable:
    "इस ब्राउज़र में बोलकर सुनाना उपलब्ध नहीं है। आप ऊपर की स्क्रिप्ट पढ़ सकते हैं।",
  reportMuted: "आवाज़ मार्गदर्शन बंद है। स्क्रिप्ट सुनने के लिए आवाज़ चालू करें।",
  reportCopyFailed:
    "स्वतः कॉपी नहीं हो सका। कॉपी करने के लिए ऊपर के सारांश को दबाकर रखें।",
  reportChecklistTitle: "कॉल करते समय यह तैयार रखें",

  fallbackHeading: "आवाज़ में दिक्कत? जो वे माँग रहे हैं उसे टैप करें:",
  fallbackCards: [
    {
      title: "पुलिस / धमकी कॉल",
      description: "डिजिटल अरेस्ट, सीबीआई, कूरियर पार्सल, या जेल की धमकी",
    },
    {
      title: "भुगतान / लिंक / बिल",
      description: "बिजली कटौती, ₹10 लिंक, क्यूआर स्कैन, या यूपीआई कलेक्ट",
    },
    {
      title: "ओटीपी / केवाईसी / बैंक",
      description: "बैंक खाता बंद, सिम बंद, ओटीपी, या AnyDesk",
    },
  ],

  familyTitle: "भरोसेमंद परिवार",
  familySubtitle:
    "एक भरोसेमंद व्यक्ति जोड़ें ताकि आप एक टैप में राहत नोट भेज सकें।",
  familySavedPrefix: "सहेजा:",
  familyNameLabel: "नाम",
  familyNamePlaceholder: "बेटा, बेटी, रोहन…",
  familyPhoneLabel: "व्हाट्सएप मोबाइल नंबर",
  familyPhonePlaceholder: "9876543210",
  familyPhoneHint: "एक मान्य 10-अंकीय भारतीय मोबाइल नंबर। आप +91 जोड़ सकते हैं।",
  familySave: "संपर्क सहेजें",
  familyUpdate: "संपर्क अपडेट करें",
  familyClear: "संपर्क हटाएँ",
  familyPrivacy: "सिर्फ इस डिवाइस पर सहेजा गया। कभी किसी सर्वर पर अपलोड नहीं।",

  analysisErrorTitle: "हम अभी उसकी जाँच नहीं कर सके।",
  tryAgain: "फिर कोशिश करें",
  retryDefault:
    "हमें कुछ साफ़ सुनाई नहीं दिया। कृपया फिर कोशिश करें, जो उन्होंने कहा वह टाइप करें, या नीचे से श्रेणी चुनें।",
  liveMsgListening: "सुन रहा है। संदिग्ध कॉल या संदेश बताएँ।",
  liveMsgSimulating: "नकली कॉल चल रही है।",
  liveMsgLive: "खतरे के शब्दों के लिए स्पीकरफोन पर सुन रहा है।",
  liveMsgAnalyzing: "संदेश की जाने-पहचाने घोटाले पैटर्न से जाँच हो रही है।",
  footerOffline: "ऑफ़लाइन कवच:",
  footerGemini: "Gemini AI:",
  footerWhatsApp: "व्हाट्सएप पुश:",
  statusReadyShort: "तैयार",
  statusNotReady: "तैयार नहीं",
  statusChecking: "जाँच हो रही",
  statusUnavailable: "अनुपलब्ध",
  statusLive: "लाइव",
  statusKeyNotSet: "कुंजी सेट नहीं",
  translating: "इस नतीजे का अनुवाद हो रहा है…",
  translateFailed: "अनुवाद नहीं हो सका। पिछला नतीजा दिखाया जा रहा है।",

  cmdListening: "आपके आदेश की प्रतीक्षा में…",
  cmdHeardPrefix: "सुना:",
  cmdArrow: "→",
  cmdOpened1930: "1930 स्क्रिप्ट खोल रहे हैं",
  cmdFamilyOpened: "व्हाट्सएप पर परिवार को सचेत कर रहे हैं",
  cmdFamilyMissing: "भरोसेमंद परिवार पैनल खोल रहे हैं",
  cmdWhatsAppOpened: "आपका व्हाट्सएप नोट खोल रहे हैं",
  cmdWhatsAppBlocked: "ब्राउज़र ने टैब रोका — व्हाट्सएप खोलने के लिए टैप करें",
  cmdWhatsAppTapToOpen: "अपना व्हाट्सएप नोट खोलने के लिए टैप करें",
  cmdReplay: "आवाज़ मार्गदर्शन दोबारा चला रहे हैं",
  cmdNewCheck: "नई जाँच शुरू कर रहे हैं",
  cmdGreenNoReport:
    "यह जाँच सुरक्षित लगती है, इसलिए 1930 रिपोर्ट की ज़रूरत नहीं। सतर्क रहें।",
  cmdUnrecognized:
    "मैं कोई आदेश नहीं समझा। कहें 'परिवार', 'व्हाट्सएप', '1930 रिपोर्ट', 'दोबारा', या 'नया'।",
  cmdNotSupported:
    "आवाज़ आदेशों के लिए माइक्रोफ़ोन सपोर्ट चाहिए, जो यह ब्राउज़र नहीं देता।",
};

const BN: UiStrings = {
  statusReady: "কবচ প্রস্তুত",
  statusConnecting: "সংযোগ হচ্ছে…",
  statusReconnecting: "আবার সংযোগ হচ্ছে",
  family: "পরিবার",
  familyAriaEmpty: "একজন বিশ্বস্ত পরিবারের যোগাযোগ যোগ করুন",
  familyAriaSaved: (name) => `বিশ্বস্ত পরিবার: ${name}। বদলাতে ট্যাপ করুন।`,
  sound: "শব্দ",
  soundMuteAria: "বলার নির্দেশনা বন্ধ করুন",
  soundUnmuteAria: "বলার নির্দেশনা চালু করুন",

  modeDescribe: "কলের বর্ণনা দিন",
  modeLive: "স্পিকারফোন লাইভ",
  modeGroupAria: "আপনি কীভাবে কলটি যাচাই করতে চান?",

  heroTitle: "সন্দেহজনক কল বা পেমেন্ট লিঙ্ক?",
  heroSubtitle: "একবার ট্যাপ করুন এবং বলুন তারা কী বলছে।",
  heroTitleLive: "এই কলটি কি প্রতারণা?",
  heroSubtitleLive:
    "সন্দেহজনক কলটি স্পিকারফোনে রাখুন এবং শুনুন চাপুন। KavachVoice কল চলাকালীন বিপদের শব্দ শোনে।",
  livePrivacyNote:
    "KavachVoice স্পিকারফোন শুনতে আপনার মাইক্রোফোন ব্যবহার করে। এটি আপনার কল সরাসরি অ্যাক্সেস বা রেকর্ড করে না।",
  liveEyebrow: "লাইভ স্পিকারফোন নজরদারি",
  tapAndSpeak: "ট্যাপ করুন ও বলুন",
  tapToListen: "শুনতে ট্যাপ করুন",
  listeningTapToCheck: "শুনছি… যাচাই করতে ট্যাপ করুন",
  simulateLiveScamCall: "লাইভ প্রতারণা কল দেখান",
  micAriaDescribe: "সন্দেহজনক কল বা বার্তা বলতে ট্যাপ করে বলুন",
  micAriaListen: "স্পিকারফোন কল শোনা শুরু করুন",
  manualLink: "এখন বলতে পারছেন না? টাইপ করুন বা টেক্সট পেস্ট করুন",
  manualLabel: "তারা যা বলেছে তা টাইপ বা পেস্ট করুন",
  manualPlaceholder: "উদাহরণ: তারা বলল বিদ্যুৎ কেটে যাবে যদি আমি এখনই ₹10 না দিই।",
  manualEmptyError: "অনুগ্রহ করে আগে কিছু টাইপ বা পেস্ট করুন।",
  checkThis: "এটি যাচাই করুন",
  micActive: "মাইক্রোফোন সক্রিয় আছে।",
  whatWeHear: "আমরা কী শুনছি",
  speakNow: "এখন বলুন…",
  startingCall: "কল শুরু হচ্ছে…",
  simulatedInProgress: "নকল কল চলছে",
  listeningSpeakerphone: "স্পিকারফোনে শুনছি…",
  stopSimulation: "সিমুলেশন থামান",
  stopAndCheck: "থামান ও যাচাই করুন",
  analyzingMessage: "পরিচিত ভারতীয় প্রতারণার ধরন দিয়ে যাচাই হচ্ছে…",
  warningWords: "এখন পর্যন্ত শোনা সতর্কতার শব্দ",
  simDisclaimer:
    "এটি পরীক্ষার জন্য একটি নকল কল। এটি আসল মাইক্রোফোনের বদলে একটি পরীক্ষা ট্রান্সক্রিপ্ট ব্যবহার করে।",
  liveMicNote:
    "মাইক্রোফোন সক্রিয়। KavachVoice আপনার ফোন স্পিকারফোনে শোনে। এটি আপনার কল সরাসরি অ্যাক্সেস করে না।",

  offlineHeading: "সক্রিয় অফলাইন কবচ • কোনো কী লাগে না",
  protections: [
    "ডিজিটাল অ্যারেস্ট / সিবিআই",
    "বিদ্যুৎ ₹10 লিঙ্ক",
    "ইউপিআই / কিউআর ফাঁদ",
    "কেওয়াইসি / সিম বন্ধ",
    "ওটিপি / স্ক্রিন শেয়ার",
  ],

  demoTitle: "ডেমো পরিস্থিতি",
  demoBadge: "৫টি পরিস্থিতি",
  demoIntro:
    "প্রতিটি পরিস্থিতি আসল ইঞ্জিন দিয়ে যাচাই হয়, তাই যা দেখা যায় তা আসল ফল।",
  languageNames: {
    auto: "স্বয়ং শনাক্ত",
    "en-IN": "English",
    "hi-IN": "हिंदी",
    "bn-IN": "বাংলা",
  },

  recentTitle: (count) => `সাম্প্রতিক নিরাপত্তা ও স্বস্তির নোট (${count})`,
  recentIntro:
    "এই ডিভাইসে সংরক্ষিত। এগুলি আগে তৈরি নোট, নতুন যাচাই নয়।",
  recentView: "সংরক্ষিত নোট দেখুন",
  recentHide: "নোট লুকান",
  recentCopy: "কপি",
  recentCopied: "কপি হয়েছে",
  recentClear: "সাম্প্রতিক নোট মুছুন",
  recentOpenWhatsApp: "হোয়াটসঅ্যাপে খুলুন",

  riskLabels: {
    RED: "প্রতারণার সতর্কতা",
    AMBER: "থামুন ও যাচাই করুন",
    GREEN: "নিরাপত্তা যাচাই",
  },

  amountPrefix: "টাকা:",
  replayVoiceGuidance: "কণ্ঠ নির্দেশনা আবার চালান",
  stopSpeaking: "বলা বন্ধ করুন",
  speakNextStep: "পরবর্তী পদক্ষেপ বলুন",
  speakNextStepHint:
    "বলুন 'পরিবার', 'হোয়াটসঅ্যাপ', '1930 রিপোর্ট', 'আবার', বা 'নতুন'।",
  whatToDoNow: "এখন কী করবেন",
  whySuspicious: "এটি সন্দেহজনক কেন",
  needMoreDetail: "আমার আরও একটি তথ্য দরকার",
  answerByVoice: "কণ্ঠে উত্তর দিন",
  answerListening: "শুনছি…",
  trustOffline: "অফলাইন কবচ যাচাই হয়েছে",
  trustHybrid: "অফলাইন কবচ + Gemini AI",
  checkAnother: "আরেকটি কল বা বার্তা যাচাই করুন",
  ttsUnavailable:
    "এই ব্রাউজারে বলে শোনানো উপলব্ধ নয়। সম্পূর্ণ লিখিত নির্দেশনা নিচে দেওয়া আছে।",
  hangUpNow: "এখনই কল কেটে দিন — লাইভ প্রতারণা ধরা পড়েছে",

  reliefTypeLabel: {
    RED: "প্রতারণার ধরন",
    AMBER: "নিরাপত্তা বিরতি",
    GREEN: "যাচাইয়ের ফল",
  },
  reliefReasonLabel: {
    RED: "এটি ভুয়া কেন",
    AMBER: "আমরা কেন থামলাম",
    GREEN: "নিরাপত্তা সারসংক্ষেপ",
  },
  reliefViewFull: "সম্পূর্ণ হোয়াটসঅ্যাপ টেক্সট দেখুন",
  reliefSendToMy: "আমার হোয়াটসঅ্যাপে স্বস্তির নোট পাঠান",
  reliefAlertName: (name) => `${name}-কে হোয়াটসঅ্যাপে সতর্ক করুন`,
  reliefAddFamily: "1-ট্যাপ সতর্কতার জন্য পরিবারের নম্বর যোগ করুন",
  reliefCopyNote: "নোট কপি",
  reliefCopied: "কপি হয়েছে",
  reliefCloudPush: "ক্লাউড অটো-পুশ",
  reliefSending: "পাঠানো হচ্ছে…",
  reliefOpensNote:
    "হোয়াটসঅ্যাপ খোলে যেখানে বার্তা পরীক্ষা ও পাঠানোর জন্য প্রস্তুত থাকে।",
  reliefCopyFailed:
    "স্বয়ংক্রিয়ভাবে কপি হয়নি। কপি করতে উপরের টেক্সট চেপে ধরে রাখুন।",
  reliefKeyNotSet:
    "হোয়াটসঅ্যাপ ক্লাউড API কী সেট নেই — উপরের 1-ট্যাপ হোয়াটসঅ্যাপ বোতাম ব্যবহার করুন।",
  reliefSentAuto: "হোয়াটসঅ্যাপ ক্লাউড থেকে স্বয়ংক্রিয়ভাবে পাঠানো হয়েছে।",
  reliefPushError:
    "এখন স্বয়ংক্রিয় হোয়াটসঅ্যাপ পাঠানো উপলব্ধ নয়। প্রস্তুত বার্তা দিয়ে হোয়াটসঅ্যাপ খুলতে পারেন।",

  reportButton: "1930 সাইবার হেল্পলাইন স্ক্রিপ্ট তৈরি করুন",
  reportModalTitle: "1930 সাইবার অপরাধ হেল্পলাইন",
  reportModalSubtitle: "অপারেটরকে পড়ে শোনানোর একটি স্ক্রিপ্ট তৈরি করুন।",
  reportCall: "1930-এ কল করুন",
  reportPrepareNote:
    "এই স্ক্রিপ্ট তৈরি করলে হেল্পলাইনে যোগাযোগ হয় না এবং কোনো সরকারি অভিযোগ জমা হয় না। আপনাকে নিজেই 1930-এ কল করতে হবে।",
  reportLoading: "আপনার 1930 স্ক্রিপ্ট তৈরি হচ্ছে…",
  reportErrorTitle: "আমরা আপনার 1930 স্ক্রিপ্ট তৈরি করতে পারিনি।",
  reportTryAgain: "আবার চেষ্টা করুন",
  reportScriptTimestamp: "স্ক্রিপ্ট তৈরি (IST) — কলের সময় নয়",
  reportCategory: "প্রতারণার ধরন",
  reportAmount: "দাবি করা টাকা",
  reportSummaryTitle: "ঘটনার সারসংক্ষেপ",
  reportReadbackTitle: "অপারেটর কী শুনবেন",
  reportReadAloud: "স্ক্রিপ্ট পড়ে শোনান",
  reportStopReading: "পড়া বন্ধ করুন",
  reportCopySummary: "1930 সারসংক্ষেপ কপি করুন",
  reportCopied: "কপি হয়েছে",
  reportTtsUnavailable:
    "এই ব্রাউজারে বলে শোনানো উপলব্ধ নয়। আপনি উপরের স্ক্রিপ্ট পড়তে পারেন।",
  reportMuted: "কণ্ঠ নির্দেশনা বন্ধ। স্ক্রিপ্ট শুনতে শব্দ চালু করুন।",
  reportCopyFailed:
    "স্বয়ংক্রিয়ভাবে কপি হয়নি। কপি করতে উপরের সারসংক্ষেপ চেপে ধরে রাখুন।",
  reportChecklistTitle: "কল করার সময় এটি প্রস্তুত রাখুন",

  fallbackHeading: "কণ্ঠে সমস্যা? তারা যা চাইছে তা ট্যাপ করুন:",
  fallbackCards: [
    {
      title: "পুলিশ / হুমকি কল",
      description: "ডিজিটাল অ্যারেস্ট, সিবিআই, কুরিয়ার পার্সেল, বা জেলের হুমকি",
    },
    {
      title: "পেমেন্ট / লিঙ্ক / বিল",
      description: "বিদ্যুৎ কাটা, ₹10 লিঙ্ক, কিউআর স্ক্যান, বা ইউপিআই কালেক্ট",
    },
    {
      title: "ওটিপি / কেওয়াইসি / ব্যাংক",
      description: "ব্যাংক অ্যাকাউন্ট বন্ধ, সিম বন্ধ, ওটিপি, বা AnyDesk",
    },
  ],

  familyTitle: "বিশ্বস্ত পরিবার",
  familySubtitle:
    "একজন বিশ্বস্ত ব্যক্তি যোগ করুন যাতে এক ট্যাপে স্বস্তির নোট পাঠাতে পারেন।",
  familySavedPrefix: "সংরক্ষিত:",
  familyNameLabel: "নাম",
  familyNamePlaceholder: "ছেলে, মেয়ে, রোহন…",
  familyPhoneLabel: "হোয়াটসঅ্যাপ মোবাইল নম্বর",
  familyPhonePlaceholder: "9876543210",
  familyPhoneHint: "একটি বৈধ 10-সংখ্যার ভারতীয় মোবাইল নম্বর। আপনি +91 যোগ করতে পারেন।",
  familySave: "যোগাযোগ সংরক্ষণ",
  familyUpdate: "যোগাযোগ হালনাগাদ",
  familyClear: "যোগাযোগ মুছুন",
  familyPrivacy: "শুধু এই ডিভাইসে সংরক্ষিত। কখনো কোনো সার্ভারে আপলোড হয় না।",

  analysisErrorTitle: "আমরা এখনই সেটি যাচাই করতে পারিনি।",
  tryAgain: "আবার চেষ্টা করুন",
  retryDefault:
    "আমরা পরিষ্কার কিছু শুনতে পাইনি। আবার চেষ্টা করুন, তারা যা বলেছে টাইপ করুন, বা নিচে থেকে একটি ধরন বেছে নিন।",
  liveMsgListening: "শুনছি। সন্দেহজনক কল বা বার্তা বলুন।",
  liveMsgSimulating: "নকল কল চলছে।",
  liveMsgLive: "বিপদের শব্দের জন্য স্পিকারফোনে শুনছি।",
  liveMsgAnalyzing: "বার্তাটি পরিচিত প্রতারণার ধরন দিয়ে যাচাই হচ্ছে।",
  footerOffline: "অফলাইন কবচ:",
  footerGemini: "Gemini AI:",
  footerWhatsApp: "হোয়াটসঅ্যাপ পুশ:",
  statusReadyShort: "প্রস্তুত",
  statusNotReady: "প্রস্তুত নয়",
  statusChecking: "যাচাই হচ্ছে",
  statusUnavailable: "অনুপলব্ধ",
  statusLive: "লাইভ",
  statusKeyNotSet: "কী সেট নেই",
  translating: "এই ফলের অনুবাদ হচ্ছে…",
  translateFailed: "অনুবাদ হয়নি। আগের ফলটি দেখানো হচ্ছে।",

  cmdListening: "আপনার নির্দেশের জন্য শুনছি…",
  cmdHeardPrefix: "শুনলাম:",
  cmdArrow: "→",
  cmdOpened1930: "1930 স্ক্রিপ্ট খুলছি",
  cmdFamilyOpened: "হোয়াটসঅ্যাপে পরিবারকে সতর্ক করছি",
  cmdFamilyMissing: "বিশ্বস্ত পরিবার প্যানেল খুলছি",
  cmdWhatsAppOpened: "আপনার হোয়াটসঅ্যাপ নোট খুলছি",
  cmdWhatsAppBlocked: "ব্রাউজার ট্যাব আটকে দিয়েছে — হোয়াটসঅ্যাপ খুলতে ট্যাপ করুন",
  cmdWhatsAppTapToOpen: "আপনার হোয়াটসঅ্যাপ নোট খুলতে ট্যাপ করুন",
  cmdReplay: "কণ্ঠ নির্দেশনা আবার চালাচ্ছি",
  cmdNewCheck: "নতুন যাচাই শুরু করছি",
  cmdGreenNoReport:
    "এই যাচাই নিরাপদ মনে হচ্ছে, তাই 1930 রিপোর্ট দরকার নেই। সতর্ক থাকুন।",
  cmdUnrecognized:
    "আমি কোনো নির্দেশ বুঝতে পারিনি। বলুন 'পরিবার', 'হোয়াটসঅ্যাপ', '1930 রিপোর্ট', 'আবার', বা 'নতুন'।",
  cmdNotSupported:
    "কণ্ঠ নির্দেশের জন্য মাইক্রোফোন সমর্থন দরকার, যা এই ব্রাউজারে নেই।",
};

const DICTIONARY: Record<ResolvedLanguage, UiStrings> = {
  "en-IN": EN,
  "hi-IN": HI,
  "bn-IN": BN,
};

/** Return the UI string bundle for a resolved language (English fallback). */
export function getUiStrings(lang: ResolvedLanguage): UiStrings {
  return DICTIONARY[lang] ?? EN;
}

/** Map a raw language code to a human label, including "auto". */
export function languageName(
  strings: UiStrings,
  code: LanguageCode,
): string {
  return strings.languageNames[code];
}
