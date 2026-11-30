import type { ReactNode } from "react";
import {
  AlertTriangle,
  Mic,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";

import { languageName, type UiStrings } from "../i18n/uiStrings";
import type { AnalyzeResponse, RiskLevel } from "../types/shield";

export interface VoiceCommandLink {
  url: string;
  label: string;
}

interface VerdictCardProps {
  strings: UiStrings;
  response: AnalyzeResponse;
  soundEnabled: boolean;
  ttsSupported: boolean;
  isSpeaking: boolean;
  clarifying: boolean;
  /** True while the hands-free voice-command session is listening. */
  speakingCommand: boolean;
  /** Localized confirmation / retry text for the last voice command. */
  commandFeedback: string | null;
  /** Tappable fallback when a popup was blocked (never claimed as opened). */
  commandLink: VoiceCommandLink | null;
  onReplay: () => void;
  onStopSpeaking: () => void;
  onClarify: () => void;
  onReset: () => void;
  onSpeakNextStep: () => void;
  /** Phase 3 extension slot (WhatsApp relief, 1930 report, …). */
  children?: ReactNode;
}

const VERDICT_THEME: Record<
  RiskLevel,
  { fill: string; Icon: typeof ShieldAlert }
> = {
  RED: { fill: "bg-danger", Icon: ShieldAlert },
  AMBER: { fill: "bg-warning", Icon: AlertTriangle },
  GREEN: { fill: "bg-safe", Icon: ShieldCheck },
};

export function VerdictCard({
  strings,
  response,
  soundEnabled,
  ttsSupported,
  isSpeaking,
  clarifying,
  speakingCommand,
  commandFeedback,
  commandLink,
  onReplay,
  onStopSpeaking,
  onClarify,
  onReset,
  onSpeakNextStep,
  children,
}: VerdictCardProps) {
  const theme = VERDICT_THEME[response.risk_level];
  const { Icon } = theme;
  const canSpeak = soundEnabled && ttsSupported;

  return (
    <section className="animate-kavach-enter flex flex-col gap-5">
      <div className={`rounded-2xl ${theme.fill} px-5 py-5 text-white`}>
        <div className="flex items-start gap-3">
          <Icon className="h-7 w-7 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tracking-wide">
              {strings.riskLabels[response.risk_level]}
            </p>
            <p className="mt-0.5 text-xl font-bold leading-tight">
              {response.scam_label}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs sm:text-sm">
              <span className="rounded-full bg-white/20 px-3 py-1 font-medium">
                {languageName(strings, response.detected_language)}
              </span>
              {response.extracted_amount ? (
                <span className="rounded-full bg-white/20 px-3 py-1 font-medium">
                  {strings.amountPrefix} {response.extracted_amount}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-ink">{response.headline}</h2>
        <p className="mt-2 text-lg leading-relaxed text-ink/80">
          {response.explanation}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {isSpeaking ? (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas"
          >
            <VolumeX className="h-5 w-5" aria-hidden="true" />
            {strings.stopSpeaking}
          </button>
        ) : (
          <button
            type="button"
            onClick={onReplay}
            disabled={!canSpeak}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {strings.replayVoiceGuidance}
          </button>
        )}

        <button
          type="button"
          onClick={onSpeakNextStep}
          aria-pressed={speakingCommand}
          className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border px-4 text-base font-medium transition-colors ${
            speakingCommand
              ? "border-ink bg-ink text-white hover:bg-ink/90"
              : "border-hairline bg-white text-ink hover:bg-canvas"
          }`}
        >
          <Mic className="h-5 w-5" aria-hidden="true" />
          {speakingCommand ? strings.cmdListening : strings.speakNextStep}
        </button>

        <p className="text-sm leading-relaxed text-ink/60">
          {strings.speakNextStepHint}
        </p>

        {commandFeedback ? (
          <p
            role="status"
            className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-base leading-relaxed text-ink/80"
          >
            {commandFeedback}
          </p>
        ) : null}

        {commandLink ? (
          <a
            href={commandLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-whatsapp bg-white px-4 text-base font-semibold text-whatsapp transition-colors hover:bg-whatsapp-surface"
          >
            {commandLink.label}
          </a>
        ) : null}
      </div>

      {!ttsSupported ? (
        <p className="text-base text-ink/60">{strings.ttsUnavailable}</p>
      ) : null}

      <div>
        <h3 className="text-base font-semibold text-ink">{strings.whatToDoNow}</h3>
        <ol className="mt-3 flex flex-col gap-3">
          {response.action_steps.map((step, index) => (
            <li
              key={index}
              className="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-4"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${theme.fill} text-sm font-bold text-white`}
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="text-base font-medium leading-relaxed text-ink sm:text-lg">
                {step}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {response.matched_signals.length > 0 ? (
        <div>
          <h3 className="text-base font-semibold text-ink">
            {strings.whySuspicious}
          </h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {response.matched_signals.map((signal, index) => (
              <li
                key={index}
                className={`rounded-full border px-3 py-2 text-sm ${
                  signal.severity === "high"
                    ? "border-danger/40 bg-danger/5 text-danger"
                    : "border-warning/40 bg-warning/5 text-warning"
                }`}
              >
                <span className="font-semibold">
                  {signal.label}:{" "}
                </span>
                <span className="text-ink/70">
                  &ldquo;{signal.matched_phrase}&rdquo;
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {response.needs_clarification && response.clarification_question ? (
        <div className="rounded-xl border border-warning/40 bg-warning/5 p-4">
          <p className="text-base font-semibold text-warning">
            {strings.needMoreDetail}
          </p>
          <p className="mt-1 text-lg leading-relaxed text-ink/80">
            {response.clarification_question}
          </p>
          <button
            type="button"
            onClick={onClarify}
            disabled={clarifying}
            className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-lg bg-ink px-5 text-base font-semibold text-white transition-colors hover:bg-ink/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mic className="h-5 w-5" aria-hidden="true" />
            {clarifying ? strings.answerListening : strings.answerByVoice}
          </button>
        </div>
      ) : null}

      {children ? <div className="flex flex-col gap-4">{children}</div> : null}

      <p className="inline-flex items-center gap-2 self-start rounded-full border border-hairline bg-canvas px-3 py-1.5 text-sm font-medium text-ink/70">
        <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-teal" />
        {response.engine_mode === "hybrid_gemini_enhanced"
          ? strings.trustHybrid
          : strings.trustOffline}
      </p>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-semibold text-ink transition-colors hover:bg-canvas"
      >
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
        {strings.checkAnother}
      </button>
    </section>
  );
}
