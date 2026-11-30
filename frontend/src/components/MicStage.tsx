import { useState } from "react";
import {
  AudioLines,
  Loader2,
  MessageSquare,
  Mic,
  Radio,
  Send,
  Square,
} from "lucide-react";

import { UNSUPPORTED_STT_MESSAGE } from "../hooks/useVoice";
import type { InputMode, TriggerHighlight } from "../types/shield";

export type VoiceStage = "idle" | "listening" | "analyzing" | "live" | "verdict";

export const MAX_TRANSCRIPT_LENGTH = 3000;

interface MicStageProps {
  stage: VoiceStage;
  level: number;
  interimTranscript: string;
  finalTranscript: string;
  /** Transcript (or category label) currently being analyzed. */
  capturedTranscript: string;
  sttSupported: boolean;
  /** Non-fatal microphone warning; speech recognition may still work. */
  micWarning: string | null;
  /** Calm retry guidance after a failed recognition attempt. */
  retryHint: string | null;
  /** Active input mode (Phase 3 dual-mode). */
  inputMode: InputMode;
  onSelectMode: (mode: InputMode) => void;
  /** Mode may not change while a session is active. */
  modeLocked: boolean;
  /** True while the mic-less simulated call is streaming. */
  simulating: boolean;
  simulatedTranscript: string;
  /** Coercion triggers actually returned by the backend during monitoring. */
  liveSignals: TriggerHighlight[];
  /** Live-session warning such as a blocked microphone. */
  liveWarning: string | null;
  onMicTap: () => void;
  onSubmitManual: (text: string) => void;
  onStopAndCheck: () => void;
  onSimulate: () => void;
  onStopSimulation: () => void;
}

const BAR_WEIGHTS = [0.35, 0.55, 0.78, 1, 0.78, 0.55, 0.35];

const MODE_OPTIONS: ReadonlyArray<{ value: InputMode; label: string }> = [
  { value: "voice_describe", label: "Describe Call / Message" },
  { value: "speakerphone_live", label: "Speakerphone Live" },
];

function VoiceLevelBars({ level }: { level: number }) {
  return (
    <div
      className="flex h-16 items-center justify-center gap-1.5"
      aria-hidden="true"
    >
      {BAR_WEIGHTS.map((weight, index) => (
        <span
          key={index}
          className="w-2 rounded-full bg-danger"
          style={{ height: `${8 + Math.round(level * 56 * weight)}px` }}
        />
      ))}
    </div>
  );
}

function ModeSelector({
  value,
  onChange,
  disabled,
}: {
  value: InputMode;
  onChange: (mode: InputMode) => void;
  disabled: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="How do you want to check the call?"
      className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-2xs"
    >
      {MODE_OPTIONS.map((option) => {
        const selected = option.value === value;
        const Icon = option.value === "voice_describe" ? MessageSquare : Radio;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-3 sm:text-sm ${
              selected
                ? "bg-[#0D253F] text-white shadow-xs"
                : "text-slate-700 hover:bg-slate-50 hover:text-slate-950"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SignalChips({ signals }: { signals: TriggerHighlight[] }) {
  if (signals.length === 0) {
    return null;
  }
  return (
    <div className="w-full text-left">
      <p className="text-sm font-medium text-ink/60">Warning words heard so far</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {signals.map((signal, index) => (
          <li
            key={index}
            className={`rounded-full border px-3 py-2 text-sm ${
              signal.severity === "high"
                ? "border-danger/40 bg-danger/5 text-danger"
                : "border-warning/40 bg-warning/5 text-warning"
            }`}
          >
            <span className="font-semibold">{signal.label}: </span>
            <span className="text-ink/70">&ldquo;{signal.matched_phrase}&rdquo;</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MicStage({
  stage,
  level,
  interimTranscript,
  finalTranscript,
  capturedTranscript,
  sttSupported,
  micWarning,
  retryHint,
  inputMode,
  onSelectMode,
  modeLocked,
  simulating,
  simulatedTranscript,
  liveSignals,
  liveWarning,
  onMicTap,
  onSubmitManual,
  onStopAndCheck,
  onSimulate,
  onStopSimulation,
}: MicStageProps) {
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState("");
  const [emptyError, setEmptyError] = useState(false);

  const listening = stage === "listening";
  const analyzing = stage === "analyzing";
  const live = stage === "live";

  if (live) {
    const stop = simulating ? onStopSimulation : onStopAndCheck;
    return (
      <section className="flex w-full flex-col items-center gap-5 rounded-2xl border border-slate-200/90 bg-white px-5 py-6 text-center shadow-2xs">
        <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em] text-slate-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-teal" aria-hidden="true" />
          LIVE SPEAKERPHONE WATCH
        </p>
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full ring-[12px] ring-red-600/15"
          />
          <button
            type="button"
            onClick={stop}
            aria-label={simulating ? "Stop the simulated call" : "Stop listening and check this call"}
            className="relative flex h-32 w-32 items-center justify-center rounded-full bg-danger text-white transition-all hover:bg-danger/90 active:scale-[0.97]"
          >
            <Square className="h-10 w-10" aria-hidden="true" />
          </button>
        </div>
        <p className="text-lg font-semibold text-ink">
          {simulating ? "Simulated call in progress" : "Listening on speakerphone…"}
        </p>

        {!simulating ? <VoiceLevelBars level={level} /> : null}

        <div className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">What we are hearing</p>
          <p className="mt-1 text-lg leading-relaxed text-ink">
            {simulating ? (
              simulatedTranscript ? (
                <span>{simulatedTranscript}</span>
              ) : (
                <span className="text-ink/40">Starting the call…</span>
              )
            ) : (
              <>
                {finalTranscript ? <span>{finalTranscript} </span> : null}
                {interimTranscript ? (
                  <span className="text-ink/50">{interimTranscript}</span>
                ) : null}
                {!finalTranscript && !interimTranscript ? (
                  <span className="text-ink/40">Speak now…</span>
                ) : null}
              </>
            )}
          </p>
        </div>

        <SignalChips signals={liveSignals} />

        {liveWarning ? (
          <p
            role="note"
            className="w-full rounded-xl border border-warning/40 bg-warning/5 p-4 text-left text-base leading-relaxed text-ink/80"
          >
            {liveWarning}
          </p>
        ) : null}

        {simulating ? (
          <p role="note" className="w-full text-left text-sm leading-relaxed text-slate-500">
            This is a simulated call for testing. It uses a test transcript instead
            of a real microphone.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-slate-500">
            The microphone is active. KavachVoice hears your phone on speakerphone.
            It does not access your call directly.
          </p>
        )}

        <button
          type="button"
          onClick={stop}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-danger px-5 text-base font-semibold text-white transition-colors hover:bg-danger/90"
        >
          <Square className="h-5 w-5" aria-hidden="true" />
          {simulating ? "Stop Simulation" : "Stop & Check Now"}
        </button>
      </section>
    );
  }

  if (listening) {
    return (
      <section className="flex w-full flex-col items-center gap-5 rounded-2xl border border-slate-200/90 bg-white px-5 py-6 text-center shadow-2xs">
        <div className="relative">
          <span aria-hidden="true" className="absolute inset-0 rounded-full ring-[12px] ring-red-600/15" />
          <button
            type="button"
            onClick={onMicTap}
            aria-label="Stop listening and check this call"
            className="relative flex h-32 w-32 items-center justify-center rounded-full bg-danger text-white transition-all hover:bg-red-700 active:scale-[0.97]"
          >
            <Square className="h-10 w-10" aria-hidden="true" />
          </button>
        </div>
        <p className="text-lg font-semibold text-ink">Listening… Tap to Check</p>
        <VoiceLevelBars level={level} />
        <div className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">What we are hearing</p>
          <p className="mt-1 text-lg leading-relaxed text-ink">
            {finalTranscript ? (
              <span>{finalTranscript} </span>
            ) : null}
            {interimTranscript ? (
              <span className="text-ink/50">{interimTranscript}</span>
            ) : null}
            {!finalTranscript && !interimTranscript ? (
              <span className="text-ink/40">Speak now…</span>
            ) : null}
          </p>
        </div>
        <SignalChips signals={liveSignals} />
        <p className="text-sm text-slate-500">The microphone is active.</p>
      </section>
    );
  }

  if (analyzing) {
    return (
      <section className="flex w-full flex-col items-center gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-6 text-center shadow-2xs">
        <button
          type="button"
          disabled
          aria-label="Analyzing"
          className="flex h-32 w-32 items-center justify-center rounded-full bg-[#0D253F] text-white"
        >
          <Loader2 className="h-10 w-10 animate-spin" aria-hidden="true" />
        </button>
        <p className="text-lg font-semibold text-ink">
          Checking against known Indian scam patterns…
        </p>
        {capturedTranscript ? (
          <p className="w-full rounded-xl border border-hairline bg-white p-4 text-left text-lg leading-relaxed text-ink/80">
            {capturedTranscript}
          </p>
        ) : null}
      </section>
    );
  }

  const submitManual = () => {
    const trimmed = manualText.trim();
    if (!trimmed) {
      setEmptyError(true);
      return;
    }
    setEmptyError(false);
    onSubmitManual(trimmed);
  };

  const showManual = manualOpen || !sttSupported;
  const liveMode = inputMode === "speakerphone_live";

  return (
    <section className="flex w-full flex-col items-center gap-4 text-center">
      <ModeSelector
        value={inputMode}
        onChange={onSelectMode}
        disabled={modeLocked}
      />

      <div className="flex w-full flex-col items-center gap-5 rounded-2xl border border-slate-200/90 bg-white px-5 py-6 text-center shadow-2xs">
        {liveMode ? (
          <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em] text-slate-500">
            <span className="h-2 w-2 animate-pulse rounded-full bg-teal" aria-hidden="true" />
            LIVE SPEAKERPHONE WATCH
          </p>
        ) : null}
        <div>
          <h2 className="text-2xl font-bold text-ink">
            {liveMode ? "Is this call a scam?" : "Suspicious call or payment link?"}
          </h2>
          <p className="mt-2 text-base leading-relaxed text-slate-600">
            {liveMode
              ? "Put the suspicious call on speakerphone and tap Listen. KavachVoice listens for threat words while the call is audible."
              : "Tap once and tell me what they are saying."}
          </p>
        </div>

        {liveMode ? (
          <p className="w-full rounded-xl bg-slate-50 px-3 py-2 text-left text-sm leading-relaxed text-slate-600">
            KavachVoice uses your microphone to hear the speakerphone. It does not
            access or record your phone call directly.
          </p>
        ) : null}

        {!sttSupported ? (
          <p
            role="note"
            className="w-full rounded-xl border border-warning/40 bg-warning/5 p-4 text-left text-base leading-relaxed text-ink/80"
          >
            {UNSUPPORTED_STT_MESSAGE}
          </p>
        ) : null}

        {micWarning && sttSupported ? (
          <p
            role="note"
            className="w-full rounded-xl border border-warning/40 bg-warning/5 p-4 text-left text-base leading-relaxed text-ink/80"
          >
            {micWarning}
          </p>
        ) : null}

        <div className="relative mt-1">
          <span
            aria-hidden="true"
            className="animate-kavach-breathe absolute inset-0 rounded-full ring-[10px] ring-[#0D253F]/[0.07]"
          />
          <button
            type="button"
            onClick={onMicTap}
            disabled={!sttSupported}
            aria-label={
              liveMode
                ? "Start listening to the speakerphone call"
                : "Tap and speak to describe the suspicious call or message"
            }
            className="relative flex h-32 w-32 items-center justify-center rounded-full bg-[#0D253F] text-white transition-all hover:bg-[#133357] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {liveMode ? (
              <AudioLines className="h-10 w-10" aria-hidden="true" />
            ) : (
              <Mic className="h-10 w-10" aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="-mt-2 text-base font-bold text-[#0D253F]">
          {liveMode ? "Tap to Listen" : "Tap & Speak"}
        </p>

        {liveMode ? (
          <button
            type="button"
            onClick={onSimulate}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-slate-50"
          >
            <AudioLines className="h-4 w-4" aria-hidden="true" />
            Simulate Live Scam Call
          </button>
        ) : null}

        {retryHint ? (
          <p
            role="note"
            className="w-full rounded-xl border border-warning/40 bg-warning/5 p-4 text-left text-base leading-relaxed text-ink/80"
          >
            {retryHint}
          </p>
        ) : null}

        {showManual ? (
          <div className="w-full text-left">
            <label
              htmlFor="manual-transcript"
              className="text-sm font-medium text-ink"
            >
              Type or paste what they said
            </label>
            <textarea
              id="manual-transcript"
              value={manualText}
              rows={4}
              maxLength={MAX_TRANSCRIPT_LENGTH}
              onChange={(event) => {
                setManualText(event.target.value);
                if (emptyError) {
                  setEmptyError(false);
                }
              }}
              placeholder="Example: They said my electricity will be cut unless I pay ₹10 now."
              className="mt-2 w-full resize-y rounded-xl border border-hairline bg-white p-3 text-lg leading-relaxed text-ink"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="text-sm text-ink/50">
                {manualText.length}/{MAX_TRANSCRIPT_LENGTH}
              </span>
              <button
                type="button"
                onClick={submitManual}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0D253F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#133357]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Check this
              </button>
            </div>
            {emptyError ? (
              <p className="mt-2 text-base text-danger">
                Please type or paste something first.
              </p>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="text-xs text-slate-500 underline underline-offset-4 transition-colors hover:text-slate-800"
          >
            Can&apos;t speak right now? Type or paste text
          </button>
        )}
      </div>
    </section>
  );
}
