/**
 * Browser voice hook: Speech-to-Text (STT) and Text-to-Speech (TTS).
 *
 * STT and TTS are managed independently so that a missing microphone or a
 * missing synthesis voice never blocks the rest of the experience. All browser
 * errors are mapped to calm, user-facing messages; raw exceptions never escape
 * the hook.
 *
 * Phase 3 adds an optional continuous ("Speakerphone Live") recognition mode.
 * Continuous mode keeps accumulating finalized segments into `liveTranscript`
 * and never auto-submits a verdict — backend analysis stays outside the hook.
 */

import { useCallback, useEffect, useRef, useState } from "react";

import type { LanguageCode, ResolvedLanguage } from "../types/shield";

/** Conservative default when the browser omits a confidence value. */
const DEFAULT_CONFIDENCE = 0.85;
const TTS_RATE = 0.92;
const TTS_PITCH = 1.0;
const START_CHIME_HZ = 660;
const START_CHIME_SECONDS = 0.14;
/** Delay before auto-restarting a continuous session the browser ended. */
const CONTINUOUS_RESTART_MS = 250;

const STT_LANGUAGE_MAP: Record<LanguageCode, string> = {
  auto: "en-IN",
  "hi-IN": "hi-IN",
  "bn-IN": "bn-IN",
  "en-IN": "en-IN",
};

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed":
    "Microphone permission is blocked. You can type instead or choose a category below.",
  "service-not-allowed":
    "Microphone permission is blocked. You can type instead or choose a category below.",
  "no-speech": "We couldn't hear anything clearly. Please try again.",
  "audio-capture": "No working microphone was detected. You can type instead.",
  network:
    "Speech recognition could not connect. Please try again or type your message.",
};

/** Errors that mean the microphone itself can never work this session. */
const FATAL_ERROR_CODES = new Set([
  "not-allowed",
  "service-not-allowed",
  "audio-capture",
]);

const MESSAGE_UNSUPPORTED =
  "Voice recognition is not available in this browser. Please type or choose a category.";
const MESSAGE_GENERIC_FAILURE =
  "Voice recognition had a problem. Please try again or type your message.";
const MESSAGE_COULD_NOT_START =
  "Voice recognition could not start. Please try again or type your message.";

export const UNSUPPORTED_STT_MESSAGE = MESSAGE_UNSUPPORTED;

export type VoiceOutcome =
  | { kind: "transcript"; transcript: string; confidence: number }
  | { kind: "empty"; reason: string; message: string };

export interface UseVoiceOptions {
  onOutcome?: (outcome: VoiceOutcome) => void;
  /** Enable continuous "Speakerphone Live" recognition. Defaults to false. */
  continuousMode?: boolean;
}

export interface VoiceApi {
  sttSupported: boolean;
  isListening: boolean;
  interimTranscript: string;
  finalTranscript: string;
  /** Finalized + interim speech combined; the live speakerphone transcript. */
  liveTranscript: string;
  confidence: number;
  voiceError: string | null;
  startListening: (language: LanguageCode) => void;
  stopListening: () => void;
  /** Immediately abandon the running session without delivering an outcome. */
  forceStopListening: () => void;
  resetTranscript: () => void;

  isSpeaking: boolean;
  ttsSupported: boolean;
  speak: (text: string, lang: ResolvedLanguage) => void;
  stopSpeaking: () => void;
}

function getRecognitionConstructor(): SpeechRecognitionStatic | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

function hasSpeechSynthesis(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Normalize a BCP-47 tag for comparison (e.g. "bn_IN" -> "bn-in"). */
function normalizeVoiceTag(tag: string): string {
  return tag.replace(/_/g, "-").toLowerCase();
}

/**
 * Choose the best available voice for `lang`.
 *
 * Falls back gracefully when a specific regional OS voice (for example a
 * Bengali `bn-IN` voice) is not installed: exact tag -> same base language ->
 * any offline-capable voice -> the browser default -> the first installed
 * voice. Returns null only when the browser exposes no voices at all, in which
 * case the caller still speaks using an explicit `lang` so guidance is never
 * silently dropped.
 */
function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: ResolvedLanguage,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }
  const target = normalizeVoiceTag(lang);
  const base = target.split("-")[0];

  const exact = voices.find((voice) => normalizeVoiceTag(voice.lang) === target);
  if (exact) {
    return exact;
  }
  const sameLanguage = voices.find(
    (voice) => normalizeVoiceTag(voice.lang).split("-")[0] === base,
  );
  if (sameLanguage) {
    return sameLanguage;
  }
  // Prefer an offline-capable voice over a network voice as a last resort.
  const localVoice = voices.find((voice) => voice.localService);
  if (localVoice) {
    return localVoice;
  }
  return voices.find((voice) => voice.default) ?? voices[0] ?? null;
}

function playStartChime(): void {
  if (typeof window === "undefined") {
    return;
  }
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  const AudioContextCtor = win.AudioContext ?? win.webkitAudioContext;
  if (!AudioContextCtor) {
    return;
  }
  try {
    const context = new AudioContextCtor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = START_CHIME_HZ;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.07, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      context.currentTime + START_CHIME_SECONDS,
    );
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + START_CHIME_SECONDS + 0.02);
    oscillator.onended = () => {
      void context.close().catch(() => undefined);
    };
  } catch {
    // Audio playback unavailable — the chime is optional.
  }
}

export function useVoice(options: UseVoiceOptions = {}): VoiceApi {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [finalTranscript, setFinalTranscript] = useState("");
  const [liveTranscript, setLiveTranscript] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const sessionRef = useRef(0);
  const finalRef = useRef("");
  const interimRef = useRef("");
  const confidenceRef = useRef(0);
  const errorRef = useRef<string | null>(null);
  const deliveredRef = useRef(false);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const liveActiveRef = useRef(false);
  const languageRef = useRef<LanguageCode>("auto");
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  const continuousModeRef = useRef(false);
  useEffect(() => {
    continuousModeRef.current = options.continuousMode === true;
  }, [options.continuousMode]);

  const sttSupportedRef = useRef(false);
  const [sttSupported] = useState(() => {
    const supported = getRecognitionConstructor() !== null;
    sttSupportedRef.current = supported;
    return supported;
  });

  const ttsSupportedRef = useRef(false);
  const [ttsSupported] = useState(() => {
    const supported = hasSpeechSynthesis();
    ttsSupportedRef.current = supported;
    return supported;
  });

  const clearRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      return;
    }
    recognition.onstart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognitionRef.current = null;
  }, []);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const resetTranscript = useCallback(() => {
    finalRef.current = "";
    interimRef.current = "";
    confidenceRef.current = 0;
    errorRef.current = null;
    deliveredRef.current = false;
    setFinalTranscript("");
    setInterimTranscript("");
    setLiveTranscript("");
    setConfidence(0);
    setVoiceError(null);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (!hasSpeechSynthesis()) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore unavailable synthesis.
    }
    setIsSpeaking(false);
  }, []);

  /**
   * Create and start one recognition session. `keepAccumulators` is true when
   * restarting a continuous session so earlier finalized speech is preserved.
   */
  const attachRecognition = useCallback(
    (language: LanguageCode, continuous: boolean, keepAccumulators: boolean) => {
      const RecognitionCtor = getRecognitionConstructor();
      if (!RecognitionCtor) {
        setVoiceError(MESSAGE_UNSUPPORTED);
        setIsListening(false);
        return;
      }

      const session = sessionRef.current + 1;
      sessionRef.current = session;
      languageRef.current = language;

      if (!keepAccumulators) {
        finalRef.current = "";
        interimRef.current = "";
        confidenceRef.current = 0;
        errorRef.current = null;
        deliveredRef.current = false;
        setFinalTranscript("");
        setInterimTranscript("");
        setLiveTranscript("");
        setConfidence(0);
      }
      setVoiceError(null);

      const buildLiveTranscript = () =>
        `${finalRef.current} ${interimRef.current}`.trim();

      const deliver = () => {
        if (deliveredRef.current || sessionRef.current !== session) {
          return;
        }
        deliveredRef.current = true;

        const transcript = finalRef.current.trim() || interimRef.current.trim();
        const errorCode = errorRef.current;
        const onOutcome = optionsRef.current.onOutcome;

        if (transcript) {
          let resolvedConfidence = confidenceRef.current;
          if (!(resolvedConfidence > 0)) {
            // Never turn a failed attempt into a high-confidence result.
            resolvedConfidence = errorCode ? 0 : DEFAULT_CONFIDENCE;
          }
          resolvedConfidence = Math.min(1, Math.max(0, resolvedConfidence));
          finalRef.current = transcript;
          interimRef.current = "";
          setFinalTranscript(transcript);
          setInterimTranscript("");
          setLiveTranscript(transcript);
          setConfidence(resolvedConfidence);
          onOutcome?.({ kind: "transcript", transcript, confidence: resolvedConfidence });
          return;
        }

        const message = errorCode
          ? (ERROR_MESSAGES[errorCode] ?? MESSAGE_GENERIC_FAILURE)
          : ERROR_MESSAGES["no-speech"];
        onOutcome?.({
          kind: "empty",
          reason: errorCode ?? "no-speech",
          message,
        });
      };

      const recognition = new RecognitionCtor();
      recognition.lang = STT_LANGUAGE_MAP[language];
      recognition.interimResults = true;
      recognition.continuous = continuous;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (sessionRef.current !== session) {
          return;
        }
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (sessionRef.current !== session) {
          return;
        }
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const alternative = result[0];
          const text = alternative.transcript.trim();
          if (!text) {
            continue;
          }
          if (result.isFinal) {
            finalRef.current = `${finalRef.current} ${text}`.trim();
            if (alternative.confidence > 0) {
              confidenceRef.current = alternative.confidence;
            }
          } else {
            interim += ` ${text}`;
          }
        }
        interimRef.current = interim.trim();
        setInterimTranscript(interimRef.current);
        setFinalTranscript(finalRef.current);
        setLiveTranscript(buildLiveTranscript());
        if (confidenceRef.current > 0) {
          setConfidence(confidenceRef.current);
        }
      };

      recognition.onerror = (event) => {
        if (sessionRef.current !== session) {
          return;
        }
        const code = event.error || "error";
        errorRef.current = code;
        if (FATAL_ERROR_CODES.has(code)) {
          // The microphone can never work; stop any continuous session.
          liveActiveRef.current = false;
        }
        if (continuous && code === "no-speech") {
          // Silence is expected during a live call; do not alarm the user.
          return;
        }
        setVoiceError(ERROR_MESSAGES[code] ?? MESSAGE_GENERIC_FAILURE);
      };

      recognition.onend = () => {
        if (sessionRef.current !== session) {
          return;
        }
        clearRecognition();
        if (continuous) {
          if (liveActiveRef.current) {
            // Restart to keep listening; browsers end continuous streams.
            clearRestartTimer();
            restartTimerRef.current = setTimeout(() => {
              restartTimerRef.current = null;
              if (liveActiveRef.current) {
                attachRecognition(languageRef.current, true, true);
              }
            }, CONTINUOUS_RESTART_MS);
            return;
          }
          setIsListening(false);
          return;
        }
        setIsListening(false);
        deliver();
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setIsListening(true);
        if (!keepAccumulators) {
          playStartChime();
        }
      } catch {
        clearRecognition();
        errorRef.current = "start-failed";
        setVoiceError(MESSAGE_COULD_NOT_START);
        setIsListening(false);
        if (!continuous) {
          deliver();
        }
      }
    },
    [clearRecognition, clearRestartTimer, stopSpeaking],
  );

  const startListening = useCallback(
    (language: LanguageCode) => {
      if (!sttSupportedRef.current) {
        setVoiceError(MESSAGE_UNSUPPORTED);
        return;
      }

      // Cancel any in-flight speech so it does not compete with recognition.
      stopSpeaking();

      const continuous = continuousModeRef.current;
      liveActiveRef.current = continuous;
      clearRestartTimer();
      attachRecognition(language, continuous, false);
    },
    [attachRecognition, clearRestartTimer, stopSpeaking],
  );

  const stopListening = useCallback(() => {
    liveActiveRef.current = false;
    clearRestartTimer();
    const recognition = recognitionRef.current;
    if (!recognition) {
      setIsListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      setIsListening(false);
      clearRecognition();
    }
  }, [clearRecognition, clearRestartTimer]);

  const forceStopListening = useCallback(() => {
    liveActiveRef.current = false;
    clearRestartTimer();
    deliveredRef.current = true;
    // Invalidate the session so no stale callback can affect a later one.
    sessionRef.current += 1;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onstart = null;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // Ignore already-stopped sessions.
      }
      try {
        recognition.abort();
      } catch {
        // Ignore already-stopped sessions.
      }
    }
    setIsListening(false);
  }, [clearRestartTimer]);

  const speak = useCallback(
    (text: string, lang: ResolvedLanguage) => {
      if (!hasSpeechSynthesis() || !ttsSupportedRef.current) {
        return;
      }
      const trimmed = text.trim();
      if (!trimmed) {
        return;
      }
      const synth = window.speechSynthesis;
      try {
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(trimmed);
        utterance.rate = TTS_RATE;
        utterance.pitch = TTS_PITCH;
        const voice = pickVoice(voicesRef.current, lang);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = lang;
        }
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        synth.speak(utterance);
        setIsSpeaking(true);
      } catch {
        setIsSpeaking(false);
      }
    },
    [],
  );

  // Load synthesis voices on mount and keep them fresh.
  useEffect(() => {
    if (!hasSpeechSynthesis()) {
      return;
    }
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    loadVoices();
    synth.addEventListener("voiceschanged", loadVoices);
    return () => {
      synth.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  // Full teardown on unmount.
  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;
      if (recognition) {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        try {
          recognition.abort();
        } catch {
          // Ignore already-stopped sessions.
        }
        recognitionRef.current = null;
      }
      sessionRef.current += 1;
      if (restartTimerRef.current !== null) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      if (hasSpeechSynthesis()) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore unavailable synthesis.
        }
      }
    };
  }, []);

  return {
    sttSupported,
    isListening,
    interimTranscript,
    finalTranscript,
    liveTranscript,
    confidence,
    voiceError,
    startListening,
    stopListening,
    forceStopListening,
    resetTranscript,
    isSpeaking,
    ttsSupported,
    speak,
    stopSpeaking,
  };
}
