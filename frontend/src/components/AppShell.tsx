import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Loader2,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";

import { DemoScenariosDrawer } from "./DemoScenariosDrawer";
import { FallbackCards } from "./FallbackCards";
import { FamilyContactDrawer } from "./FamilyContactDrawer";
import { KavachLogo } from "./KavachLogo";
import { LanguagePill } from "./LanguagePill";
import { MAX_TRANSCRIPT_LENGTH, MicStage, type VoiceStage } from "./MicStage";
import { RecentReliefNotes } from "./RecentReliefNotes";
import { Report1930Modal } from "./Report1930Modal";
import { VerdictCard } from "./VerdictCard";
import { WhatsAppReliefCard } from "./WhatsAppReliefCard";
import { useAudioMeter } from "../hooks/useAudioMeter";
import { useFamilyContact } from "../hooks/useFamilyContact";
import { useVoice, type VoiceOutcome } from "../hooks/useVoice";
import { analyzeSpeech, fetchHealth } from "../services/api";
import {
  SIMULATED_LIVE_SCENARIO_ID,
  findDemoScenario,
  type DemoScenario,
} from "../data/demoScenarios";
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  FallbackCardType,
  HealthResponse,
  InputMode,
  LanguageCode,
  Report1930Request,
  TriggerHighlight,
} from "../types/shield";

type ConnectionState =
  | { kind: "loading" }
  | { kind: "online"; health: HealthResponse }
  | { kind: "offline" };

const FALLBACK_LABELS: Record<FallbackCardType, string> = {
  police_threat: "Police / threat call",
  payment_link: "Payment / link / bill",
  otp_kyc: "OTP / KYC / bank",
};

const OFFLINE_PROTECTIONS = [
  "Digital Arrest / CBI",
  "Electricity ₹10 Link",
  "UPI / QR Trap",
  "KYC / SIM Block",
  "OTP / Screen-Share",
] as const;

/** Minimum meaningful words before a live transcript is worth checking. */
const LIVE_MIN_WORDS = 4;
/** Target spacing between incremental live checks. */
const LIVE_MIN_INTERVAL_MS = 2000;
const LIVE_CONFIDENCE = 0.9;
/** Approximate wall-clock time for the simulated call stream. */
const SIMULATION_TOTAL_MS = 3000;

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "We could not reach the KavachVoice service.";
}

/** Our own permission-blocked copy is shared by both hooks. */
function isPermissionDenied(message: string | null): boolean {
  return message !== null && message.toLowerCase().includes("permission is blocked");
}

function capTranscript(value: string): string {
  return value.length > MAX_TRANSCRIPT_LENGTH
    ? value.slice(0, MAX_TRANSCRIPT_LENGTH)
    : value;
}

export function AppShell() {
  const [connection, setConnection] = useState<ConnectionState>({
    kind: "loading",
  });

  const [language, setLanguage] = useState<LanguageCode>("auto");
  const [inputMode, setInputMode] = useState<InputMode>("voice_describe");
  const [stage, setStage] = useState<VoiceStage>("idle");
  const [capturedText, setCapturedText] = useState("");
  const [originalTranscript, setOriginalTranscript] = useState("");
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [retryHint, setRetryHint] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [clarifying, setClarifying] = useState(false);

  const [liveSignals, setLiveSignals] = useState<TriggerHighlight[]>([]);
  const [liveInterrupted, setLiveInterrupted] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simulatedTranscript, setSimulatedTranscript] = useState("");
  const [familyDrawerOpen, setFamilyDrawerOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const meter = useAudioMeter();
  const family = useFamilyContact();
  const voice = useVoice({
    onOutcome: handleVoiceOutcome,
    continuousMode: inputMode === "speakerphone_live",
  });

  const lastRequestRef = useRef<AnalyzeRequest | null>(null);
  const baseTranscriptRef = useRef("");
  const clarifyingRef = useRef(false);
  const autoPlayedRef = useRef<AnalyzeResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // --- Live speakerphone controller refs -----------------------------------
  const liveAbortRef = useRef<AbortController | null>(null);
  const liveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveAnalyzedRef = useRef("");
  const liveLastFireRef = useRef(0);
  const liveConfirmedRedRef = useRef(false);
  const liveTranscriptRef = useRef("");

  // --- Health check (Phase 0 contract preserved) ---------------------------
  const loadHealth = useCallback(async (signal?: AbortSignal) => {
    setConnection({ kind: "loading" });
    try {
      const health = await fetchHealth(signal);
      setConnection({ kind: "online", health });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setConnection({ kind: "offline" });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadHealth(controller.signal);
    return () => controller.abort();
  }, [loadHealth]);

  // --- Recent relief history ----------------------------------------------
  const recordRecent = useCallback(
    (result: AnalyzeResponse) => {
      family.addRecentRelief({
        riskLevel: result.risk_level,
        scamLabel: result.scam_label,
        headline: result.headline,
        formattedMessage: result.whatsapp_relief.formatted_message,
        waSelfUrl: result.whatsapp_relief.wa_self_url,
      });
    },
    [family],
  );

  // --- Analysis ------------------------------------------------------------
  const performAnalysis = useCallback(
    async (request: AnalyzeRequest, displayText: string) => {
      setStage("analyzing");
      setAnalysisError(null);
      setRetryHint(null);
      setCapturedText(displayText);
      setOriginalTranscript((request.transcript ?? "").trim());
      setLiveInterrupted(false);

      // Every request carries the saved family contact when available.
      const enriched: AnalyzeRequest = {
        ...request,
        family_name: family.familyContact?.name ?? null,
        family_phone: family.familyContact?.phone ?? null,
      };
      lastRequestRef.current = enriched;

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const result = await analyzeSpeech(enriched, controller.signal);
        abortRef.current = null;
        setResponse(result);
        setStage("verdict");
        recordRecent(result);
        if (result.risk_level === "RED" || result.risk_level === "GREEN") {
          setFailedAttempts(0);
        }
      } catch (error) {
        abortRef.current = null;
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        // Preserve the transcript and never fabricate a verdict.
        setAnalysisError(describeError(error));
        setStage("idle");
      }
    },
    [family.familyContact, recordRecent],
  );

  const handleRetry = () => {
    const request = lastRequestRef.current;
    if (request) {
      void performAnalysis(request, capturedText);
    }
  };

  // --- Voice recognition outcomes (Phase 2 single-turn) --------------------
  function handleVoiceOutcome(outcome: VoiceOutcome) {
    meter.stopMeter();
    const wasClarification = clarifyingRef.current;
    clarifyingRef.current = false;
    setClarifying(false);

    if (outcome.kind === "transcript") {
      if (wasClarification) {
        const base = baseTranscriptRef.current;
        const combined = capTranscript(
          `Original description: ${base}\n\nUser clarification: ${outcome.transcript}`,
        );
        void performAnalysis(
          {
            transcript: combined,
            language,
            confidence: outcome.confidence,
            input_mode: "voice_describe",
            failed_attempts: failedAttempts,
          },
          combined,
        );
      } else {
        baseTranscriptRef.current = outcome.transcript;
        void performAnalysis(
          {
            transcript: outcome.transcript,
            language,
            confidence: outcome.confidence,
            input_mode: "voice_describe",
            failed_attempts: failedAttempts,
          },
          outcome.transcript,
        );
      }
      return;
    }

    // Empty / failed recognition: count exactly once and guide the user.
    setFailedAttempts((count) => count + 1);
    setRetryHint(outcome.message);
    setStage("idle");
  }

  const startCapture = useCallback(
    (isClarification: boolean) => {
      if (!voice.sttSupported) {
        return;
      }
      clarifyingRef.current = isClarification;
      setClarifying(isClarification);
      setAnalysisError(null);
      setRetryHint(null);
      setCapturedText("");
      setStage("listening");
      void meter.startMeter();
      voice.startListening(language);
    },
    [language, meter, voice],
  );

  // --- Live speakerphone session -------------------------------------------
  const clearLiveTimers = useCallback(() => {
    if (liveTimerRef.current !== null) {
      clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (simTimerRef.current !== null) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  }, []);

  const stopSimulation = useCallback(() => {
    clearLiveTimers();
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
    setSimulating(false);
    setSimulatedTranscript("");
    setStage((current) => (current === "live" ? "idle" : current));
  }, [clearLiveTimers]);

  const handleLiveRed = useCallback(
    (result: AnalyzeResponse, transcript: string) => {
      liveConfirmedRedRef.current = true;
      clearLiveTimers();
      liveAbortRef.current?.abort();
      liveAbortRef.current = null;
      setSimulating(false);
      setSimulatedTranscript("");
      // Stop listening and metering BEFORE the verdict is spoken, so the
      // recognition stream never hears KavachVoice's own TTS output.
      voice.forceStopListening();
      meter.stopMeter();
      setOriginalTranscript(transcript);
      setLiveInterrupted(true);
      setLiveSignals(result.matched_signals);
      setResponse(result);
      setAnalysisError(null);
      setStage("verdict");
      recordRecent(result);
    },
    [clearLiveTimers, meter, recordRecent, voice],
  );

  const runLiveAnalysis = useCallback(
    async (
      transcript: string,
      lang: LanguageCode,
      confidence: number,
      final: boolean,
    ) => {
      const trimmed = transcript.trim();
      if (!trimmed) {
        return;
      }
      if (!final && countWords(trimmed) < LIVE_MIN_WORDS) {
        return;
      }
      if (liveConfirmedRedRef.current || trimmed === liveAnalyzedRef.current) {
        return;
      }
      liveAnalyzedRef.current = trimmed;
      liveAbortRef.current?.abort();
      const controller = new AbortController();
      liveAbortRef.current = controller;
      try {
        const result = await analyzeSpeech(
          {
            transcript: trimmed,
            language: lang,
            confidence: confidence > 0 ? confidence : LIVE_CONFIDENCE,
            input_mode: "speakerphone_live",
            failed_attempts: 0,
            family_name: family.familyContact?.name ?? null,
            family_phone: family.familyContact?.phone ?? null,
          },
          controller.signal,
        );
        if (controller.signal.aborted || liveConfirmedRedRef.current) {
          return;
        }
        if (result.risk_level === "RED") {
          handleLiveRed(result, trimmed);
          return;
        }
        // AMBER / GREEN never interrupt listening; only update the live chips.
        setLiveSignals(result.matched_signals);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        // Incremental checks are best-effort; a final analysis reports errors.
      }
    },
    [family.familyContact, handleLiveRed],
  );

  const startLiveSession = useCallback(() => {
    if (!voice.sttSupported || simulating) {
      return;
    }
    clearLiveTimers();
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
    liveConfirmedRedRef.current = false;
    liveAnalyzedRef.current = "";
    liveLastFireRef.current = 0;
    setAnalysisError(null);
    setRetryHint(null);
    setCapturedText("");
    setResponse(null);
    setLiveSignals([]);
    setLiveInterrupted(false);
    setOriginalTranscript("");
    voice.resetTranscript();
    setStage("live");
    void meter.startMeter();
    voice.startListening(language);
  }, [clearLiveTimers, language, meter, simulating, voice]);

  const handleStopAndCheck = useCallback(() => {
    const transcript = voice.liveTranscript.trim();
    clearLiveTimers();
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
    voice.forceStopListening();
    meter.stopMeter();
    if (!transcript || countWords(transcript) === 0) {
      // Never fabricate a verdict from an empty session.
      setRetryHint(
        "We couldn't hear anything clearly. Please try again, type what they said, or pick a category below.",
      );
      setStage("idle");
      return;
    }
    void performAnalysis(
      {
        transcript,
        language,
        confidence: voice.confidence > 0 ? voice.confidence : LIVE_CONFIDENCE,
        input_mode: "speakerphone_live",
        failed_attempts: 0,
      },
      transcript,
    );
  }, [clearLiveTimers, language, meter, performAnalysis, voice]);

  const finishSimulation = useCallback(
    (scenario: DemoScenario) => {
      clearLiveTimers();
      liveAbortRef.current?.abort();
      liveAbortRef.current = null;
      setSimulating(false);
      setSimulatedTranscript("");
      void performAnalysis(
        {
          transcript: scenario.transcript,
          language: scenario.language,
          confidence: scenario.confidence,
          input_mode: "speakerphone_live",
          failed_attempts: 0,
        },
        scenario.transcript,
      );
    },
    [clearLiveTimers, performAnalysis],
  );

  const handleSimulate = useCallback(() => {
    if (simulating || stage === "analyzing" || stage === "listening") {
      return;
    }
    const scenario = findDemoScenario(SIMULATED_LIVE_SCENARIO_ID);
    if (!scenario) {
      return;
    }
    clearLiveTimers();
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
    liveConfirmedRedRef.current = false;
    liveAnalyzedRef.current = "";
    liveLastFireRef.current = 0;
    setAnalysisError(null);
    setRetryHint(null);
    setCapturedText("");
    setResponse(null);
    setLiveSignals([]);
    setLiveInterrupted(false);
    setOriginalTranscript(scenario.transcript);
    setSimulatedTranscript("");
    setSimulating(true);
    setStage("live");

    const words = scenario.transcript.split(/\s+/).filter(Boolean);
    const stepMs = Math.max(
      60,
      Math.round(SIMULATION_TOTAL_MS / Math.max(1, words.length)),
    );
    let index = 0;
    let lastFire = 0;
    simTimerRef.current = setInterval(() => {
      index += 1;
      const partial = words.slice(0, index).join(" ");
      setSimulatedTranscript(partial);
      const now = Date.now();
      if (index < words.length && now - lastFire >= LIVE_MIN_INTERVAL_MS) {
        lastFire = now;
        void runLiveAnalysis(partial, scenario.language, scenario.confidence, false);
      }
      if (index >= words.length) {
        if (simTimerRef.current !== null) {
          clearInterval(simTimerRef.current);
          simTimerRef.current = null;
        }
        if (!liveConfirmedRedRef.current) {
          finishSimulation(scenario);
        }
      }
    }, stepMs);
  }, [clearLiveTimers, finishSimulation, runLiveAnalysis, simulating, stage]);

  const handleMicTap = useCallback(() => {
    if (stage === "analyzing") {
      return;
    }
    if (inputMode === "speakerphone_live") {
      if (stage === "live") {
        handleStopAndCheck();
        return;
      }
      startLiveSession();
      return;
    }
    if (stage === "listening") {
      voice.stopListening();
      return;
    }
    startCapture(false);
  }, [
    handleStopAndCheck,
    inputMode,
    stage,
    startCapture,
    startLiveSession,
    voice,
  ]);

  // --- Live transcript → throttled incremental analysis --------------------
  useEffect(() => {
    liveTranscriptRef.current = voice.liveTranscript;
  }, [voice.liveTranscript]);

  useEffect(() => {
    if (stage !== "live" || simulating) {
      return;
    }
    if (liveConfirmedRedRef.current) {
      return;
    }
    const transcript = voice.liveTranscript.trim();
    if (countWords(transcript) < LIVE_MIN_WORDS) {
      return;
    }
    if (transcript === liveAnalyzedRef.current) {
      return;
    }
    if (liveTimerRef.current !== null) {
      // A check is already scheduled; it will use the latest transcript.
      return;
    }
    const elapsed = Date.now() - liveLastFireRef.current;
    const delay = Math.max(0, LIVE_MIN_INTERVAL_MS - elapsed);
    liveTimerRef.current = setTimeout(() => {
      liveTimerRef.current = null;
      if (liveConfirmedRedRef.current) {
        return;
      }
      const latest = liveTranscriptRef.current.trim();
      if (countWords(latest) < LIVE_MIN_WORDS || latest === liveAnalyzedRef.current) {
        return;
      }
      liveLastFireRef.current = Date.now();
      void runLiveAnalysis(latest, language, voice.confidence, false);
    }, delay);
  }, [stage, simulating, voice.liveTranscript, voice.confidence, language, runLiveAnalysis]);

  // End the live session calmly if the microphone can never work.
  useEffect(() => {
    if (stage !== "live" || simulating) {
      return;
    }
    const error = voice.voiceError ?? meter.micError;
    if (!error) {
      return;
    }
    voice.forceStopListening();
    meter.stopMeter();
    setRetryHint(error);
    setStage("idle");
  }, [stage, simulating, voice, voice.voiceError, meter, meter.micError]);

  // --- Manual entry & fallback cards ---------------------------------------
  const handleManualSubmit = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      baseTranscriptRef.current = trimmed;
      void performAnalysis(
        {
          transcript: trimmed,
          language,
          confidence: 1,
          input_mode: "voice_describe",
          failed_attempts: failedAttempts,
        },
        trimmed,
      );
    },
    [language, failedAttempts, performAnalysis],
  );

  const handleFallbackSelect = useCallback(
    (card: FallbackCardType) => {
      baseTranscriptRef.current = "";
      void performAnalysis(
        {
          transcript: "",
          language,
          input_mode: "fallback_card",
          fallback_card: card,
          failed_attempts: failedAttempts,
        },
        FALLBACK_LABELS[card],
      );
    },
    [language, failedAttempts, performAnalysis],
  );

  const handleDemoSelect = useCallback(
    (scenario: DemoScenario) => {
      if (stage === "analyzing" || simulating) {
        return;
      }
      setLanguage(scenario.language);
      void performAnalysis(
        {
          transcript: scenario.transcript,
          language: scenario.language,
          confidence: scenario.confidence,
          input_mode: scenario.mode,
          failed_attempts: 0,
        },
        scenario.transcript,
      );
    },
    [performAnalysis, simulating, stage],
  );

  const handleSelectMode = useCallback(
    (mode: InputMode) => {
      if (stage === "listening" || stage === "analyzing" || stage === "live") {
        return;
      }
      setInputMode(mode);
      setRetryHint(null);
    },
    [stage],
  );

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    clearLiveTimers();
    liveAbortRef.current?.abort();
    liveAbortRef.current = null;
    voice.stopSpeaking();
    voice.forceStopListening();
    voice.resetTranscript();
    meter.stopMeter();
    clarifyingRef.current = false;
    autoPlayedRef.current = null;
    baseTranscriptRef.current = "";
    lastRequestRef.current = null;
    liveConfirmedRedRef.current = false;
    liveAnalyzedRef.current = "";
    liveLastFireRef.current = 0;
    setClarifying(false);
    setResponse(null);
    setCapturedText("");
    setOriginalTranscript("");
    setAnalysisError(null);
    setRetryHint(null);
    setFailedAttempts(0);
    setLiveSignals([]);
    setLiveInterrupted(false);
    setSimulating(false);
    setSimulatedTranscript("");
    setReportOpen(false);
    setStage("idle");
  }, [clearLiveTimers, meter, voice]);

  const handleReplay = useCallback(() => {
    if (response) {
      voice.speak(response.spoken_reply, response.detected_language);
    }
  }, [response, voice]);

  const handleToggleSound = useCallback(() => {
    if (soundEnabled) {
      voice.stopSpeaking();
    }
    setSoundEnabled(!soundEnabled);
  }, [soundEnabled, voice]);

  // Auto-play each newly received verdict exactly once.
  useEffect(() => {
    if (stage !== "verdict" || !response) {
      return;
    }
    if (autoPlayedRef.current === response) {
      return;
    }
    autoPlayedRef.current = response;
    if (soundEnabled && voice.ttsSupported) {
      voice.speak(response.spoken_reply, response.detected_language);
    }
  }, [stage, response, soundEnabled, voice]);

  // Abort every in-flight request and timer on unmount.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      liveAbortRef.current?.abort();
      if (liveTimerRef.current !== null) {
        clearTimeout(liveTimerRef.current);
      }
      if (simTimerRef.current !== null) {
        clearInterval(simTimerRef.current);
      }
    };
  }, []);

  const micPermissionDenied =
    isPermissionDenied(meter.micError) || isPermissionDenied(voice.voiceError);

  const showFallbackCards =
    failedAttempts >= 2 ||
    response?.show_fallback_cards === true ||
    !voice.sttSupported ||
    micPermissionDenied;

  const modeLocked =
    stage === "listening" || stage === "analyzing" || stage === "live";

  const liveWarning = simulating ? null : voice.voiceError;

  const reportRequest: Report1930Request | null = useMemo(() => {
    if (!response) {
      return null;
    }
    const truthfulTranscript = originalTranscript.trim()
      ? originalTranscript.trim()
      : capturedText.trim()
        ? `User reported: ${capturedText.trim()}`
        : "User requested a 1930 cybercrime report.";
    return {
      transcript: truthfulTranscript.slice(0, MAX_TRANSCRIPT_LENGTH),
      scam_category: response.scam_category,
      scam_label: response.scam_label,
      language: response.detected_language,
      demanded_amount: response.extracted_amount,
      caller_info: null,
    };
  }, [response, originalTranscript, capturedText]);

  const liveMessage =
    stage === "listening"
      ? "Listening. Describe the suspicious call or message."
      : stage === "live"
        ? simulating
          ? "Simulated call in progress."
          : "Listening on speakerphone for threat words."
        : stage === "analyzing"
          ? "Checking the message against known scam patterns."
          : stage === "verdict" && response
            ? `Result: ${response.risk_level}. ${response.headline}`
            : "";

  const healthLabel =
    connection.kind === "online"
      ? "Shield Ready"
      : connection.kind === "loading"
        ? "Connecting…"
        : "Reconnecting";
  const healthDot =
    connection.kind === "online"
      ? "bg-teal"
      : connection.kind === "loading"
        ? "bg-slate-400"
        : "bg-warning";

  const offlineShieldStatus =
    connection.kind === "online"
      ? connection.health.offline_shield_ready
        ? "Ready"
        : "Not ready"
      : connection.kind === "loading"
        ? "Checking"
        : "Unavailable";
  const llmStatus =
    connection.kind === "online" ? connection.health.llm_deep_check : "unavailable";
  const whatsappStatus =
    connection.kind === "online"
      ? connection.health.whatsapp_auto_push
      : "unavailable";

  const showReportAction =
    response !== null && (response.risk_level === "RED" || response.risk_level === "AMBER");

  return (
    <div className="min-h-screen bg-[#F3F2EE]">
      <div className="mx-auto flex min-h-screen w-full max-w-[448px] flex-col justify-between overflow-hidden bg-[#FAFAF9] px-5 py-6 sm:my-6 sm:min-h-0 sm:rounded-[28px] sm:border sm:border-slate-200/90 sm:px-6 sm:shadow-[0_18px_48px_-18px_rgba(13,37,63,0.12)]">
        <header className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <KavachLogo className="h-11 w-11 shrink-0 object-contain" />
            <div className="min-w-0">
              <h1 className="text-[17px] font-bold leading-tight tracking-tight text-[#0D253F]">
                KavachVoice
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-slate-600">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 shrink-0 rounded-full ${healthDot}`}
                />
                {healthLabel}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFamilyDrawerOpen(true)}
              aria-label={
                family.familyContact
                  ? `Trusted family: ${family.familyContact.name}. Tap to edit.`
                  : "Add a trusted family contact"
              }
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              {family.familyContact ? (
                <Check aria-hidden="true" className="h-4 w-4 text-safe" />
              ) : (
                <Users aria-hidden="true" className="h-4 w-4" />
              )}
              <span className="max-w-[72px] truncate">
                {family.familyContact
                  ? family.familyContact.name
                  : "Family"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? "Mute spoken guidance" : "Turn on spoken guidance"}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
            >
              {soundEnabled ? (
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5" aria-hidden="true" />
              )}
              Sound
            </button>
          </div>
        </header>

        <main className="mt-6 flex flex-1 flex-col gap-5">
          <p className="sr-only" role="status" aria-live="polite">
            {liveMessage}
          </p>

          <LanguagePill
            value={language}
            onChange={setLanguage}
            disabled={modeLocked}
          />

          {analysisError ? (
            <div className="rounded-xl border border-danger/40 bg-danger/5 p-4">
              <p className="text-base font-semibold text-danger">
                We couldn&apos;t check that just now.
              </p>
              <p className="mt-1 text-base leading-relaxed text-ink/70">
                {analysisError}
              </p>
              {capturedText ? (
                <p className="mt-2 rounded-lg border border-hairline bg-white p-3 text-base leading-relaxed text-ink/80">
                  {capturedText}
                </p>
              ) : null}
              <button
                type="button"
                onClick={handleRetry}
                className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Try again
              </button>
            </div>
          ) : null}

          {stage === "verdict" && response ? (
            <>
              {liveInterrupted ? (
                <div
                  role="alert"
                  className="flex items-center gap-3 rounded-xl bg-danger px-4 py-3 text-white"
                >
                  <ShieldAlert aria-hidden="true" className="h-6 w-6 shrink-0" />
                  <p className="text-lg font-bold tracking-wide">
                    HANG UP NOW — LIVE SCAM DETECTED
                  </p>
                </div>
              ) : null}
              <VerdictCard
                response={response}
                soundEnabled={soundEnabled}
                ttsSupported={voice.ttsSupported}
                isSpeaking={voice.isSpeaking}
                clarifying={clarifying}
                onToggleSound={handleToggleSound}
                onReplay={handleReplay}
                onStopSpeaking={voice.stopSpeaking}
                onClarify={() => startCapture(true)}
                onReset={handleReset}
              >
                <WhatsAppReliefCard
                  response={response}
                  familyContact={family.familyContact}
                  onRequestFamilyContact={() => setFamilyDrawerOpen(true)}
                />
                {showReportAction ? (
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-base font-semibold text-white transition-colors hover:bg-danger/90"
                  >
                    <PhoneCall className="h-5 w-5" aria-hidden="true" />
                    Prepare 1930 Cybercrime Helpline Script
                  </button>
                ) : null}
              </VerdictCard>
            </>
          ) : (
            <MicStage
              stage={stage}
              level={meter.level}
              interimTranscript={voice.interimTranscript}
              finalTranscript={voice.finalTranscript}
              capturedTranscript={capturedText}
              sttSupported={voice.sttSupported}
              micWarning={voice.sttSupported ? meter.micError : null}
              retryHint={retryHint}
              inputMode={inputMode}
              onSelectMode={handleSelectMode}
              modeLocked={modeLocked}
              simulating={simulating}
              simulatedTranscript={simulatedTranscript}
              liveSignals={liveSignals}
              liveWarning={liveWarning}
              onMicTap={handleMicTap}
              onSubmitManual={handleManualSubmit}
              onStopAndCheck={handleStopAndCheck}
              onSimulate={handleSimulate}
              onStopSimulation={stopSimulation}
            />
          )}

          {stage === "idle" ? (
            <section
              aria-label="Active offline protections"
              className="rounded-2xl border border-slate-200/80 bg-white/85 px-4 py-3"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Active Offline Shields • Zero Keys Needed
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {OFFLINE_PROTECTIONS.map((protection) => (
                  <li
                    key={protection}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-700"
                  >
                    <Check aria-hidden="true" className="h-3 w-3 shrink-0 text-teal" />
                    {protection}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {showFallbackCards ? (
            <FallbackCards
              busy={stage === "analyzing"}
              onSelect={handleFallbackSelect}
            />
          ) : null}

          {stage === "idle" ? (
            <>
              <DemoScenariosDrawer
                busy={false}
                disabled={simulating}
                onSelect={handleDemoSelect}
              />
              <RecentReliefNotes
                recentReliefs={family.recentReliefs}
                onClear={family.clearRecentReliefs}
              />
            </>
          ) : null}
        </main>

        <footer className="-mx-5 mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-slate-200/80 bg-slate-50/80 px-4 py-3 text-[11px] text-slate-500 sm:-mx-6">
          <span className="whitespace-nowrap">
            <span className="mr-1 text-teal" aria-hidden="true">●</span>
            Offline Shield: {offlineShieldStatus}
          </span>
          <span className="whitespace-nowrap">
            AI Deep Check: {llmStatus}
          </span>
          <span className="whitespace-nowrap">
            WhatsApp Push: {whatsappStatus}
          </span>
          {connection.kind === "offline" ? (
            <button
              type="button"
              onClick={() => void loadHealth()}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink/70 underline underline-offset-4"
            >
              <Loader2 aria-hidden="true" className="h-3 w-3" />
              Retry
            </button>
          ) : null}
        </footer>

        <FamilyContactDrawer
          open={familyDrawerOpen}
          onClose={() => setFamilyDrawerOpen(false)}
          familyContact={family.familyContact}
          onSave={family.saveFamilyContact}
          onClear={family.clearFamilyContact}
        />

        {reportRequest && response ? (
          <Report1930Modal
            open={reportOpen}
            onClose={() => setReportOpen(false)}
            request={reportRequest}
            language={response.detected_language}
            soundEnabled={soundEnabled}
            ttsSupported={voice.ttsSupported}
            isSpeaking={voice.isSpeaking}
            speak={voice.speak}
            stopSpeaking={voice.stopSpeaking}
          />
        ) : null}
      </div>
    </div>
  );
}
