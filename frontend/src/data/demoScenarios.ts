/**
 * Mic-less evaluation scenarios.
 *
 * These are test *inputs* only. Every scenario is sent to the real
 * `POST /api/analyze` endpoint and the returned verdict is shown verbatim —
 * no verdict, signal, or relief text is fabricated in the frontend.
 */

import type { InputMode, LanguageCode } from "../types/shield";

export interface DemoScenario {
  id: string;
  label: string;
  mode: InputMode;
  language: LanguageCode;
  confidence: number;
  transcript: string;
}

export const DEMO_SCENARIOS: readonly DemoScenario[] = [
  {
    id: "digital_arrest_hinglish",
    label: "Digital Arrest Call (Hinglish)",
    mode: "speakerphone_live",
    language: "auto",
    confidence: 0.94,
    transcript:
      "Phone pe CBI police bol rahe hain mera FedEx parcel pakda gaya hai aur 50,000 rupaye transfer karna hoga warna digital arrest ho jayega, call mat katna.",
  },
  {
    id: "electricity_cutoff_en",
    label: "Electricity ₹10 Link (English)",
    mode: "demo",
    language: "en-IN",
    confidence: 0.95,
    transcript:
      "I got a message saying my electricity will be cut tonight at 9:30 PM unless I pay 10 rupees on this APK bill update link immediately.",
  },
  {
    id: "upi_qr_bengali",
    label: "UPI QR / PIN Trap (বাংলা)",
    mode: "demo",
    language: "bn-IN",
    confidence: 0.93,
    transcript:
      "একজন ফোন করে বলছে টাকা ঢুকবে তাই কিউআর কোড স্ক্যান করে এখনই ইউপিআই পিন দিন।",
  },
  {
    id: "noisy_garbled",
    label: "Noisy / Unclear Audio",
    mode: "demo",
    language: "auto",
    confidence: 0.42,
    transcript: "hello... traffic noise... pay something",
  },
  {
    id: "safe_clinic",
    label: "Safe Everyday Call",
    mode: "demo",
    language: "en-IN",
    confidence: 0.96,
    transcript:
      "My doctor clinic called to confirm my 5 PM appointment tomorrow evening.",
  },
];

/** The scenario streamed by the "Simulate Live Scam Call" action. */
export const SIMULATED_LIVE_SCENARIO_ID = "digital_arrest_hinglish";

export function findDemoScenario(id: string): DemoScenario | undefined {
  return DEMO_SCENARIOS.find((scenario) => scenario.id === id);
}
