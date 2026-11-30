/**
 * WhatsApp relief note card.
 *
 * Mounted inside `VerdictCard`'s children slot. It only presents and shares the
 * relief content the backend already generated — it never invents messages and
 * never claims a message was delivered without a confirmed backend response.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  TriangleAlert,
} from "lucide-react";

import { sendWhatsAppRelief } from "../services/api";
import type { FamilyContact } from "../hooks/useFamilyContact";
import type { UiStrings } from "../i18n/uiStrings";
import type { AnalyzeResponse, RiskLevel } from "../types/shield";

type PushState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "keyNotSet"; detail: string }
  | { kind: "error"; detail: string };

type CopyState = "idle" | "copied" | "failed";

interface WhatsAppReliefCardProps {
  strings: UiStrings;
  response: AnalyzeResponse;
  familyContact: FamilyContact | null;
  onRequestFamilyContact: () => void;
}

/** Risk-aware left accent for the reassurance line. */
const ACCENT_BORDER: Record<RiskLevel, string> = {
  RED: "border-l-red-500",
  AMBER: "border-l-amber-500",
  GREEN: "border-l-emerald-600",
};

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Unknown error.";
}

export function WhatsAppReliefCard({
  strings,
  response,
  familyContact,
  onRequestFamilyContact,
}: WhatsAppReliefCardProps) {
  const relief = response.whatsapp_relief;
  const risk = response.risk_level;
  const [pushState, setPushState] = useState<PushState>({ kind: "idle" });
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!navigator.clipboard?.writeText) {
      setCopyState("failed");
      return;
    }
    try {
      await navigator.clipboard.writeText(relief.formatted_message);
      setCopyState("copied");
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopyState("idle");
      }, 2000);
    } catch {
      setCopyState("failed");
    }
  }, [relief.formatted_message]);

  const handleAutoPush = useCallback(async () => {
    if (pushState.kind === "sending") {
      return;
    }
    setPushState({ kind: "sending" });
    try {
      const result = await sendWhatsAppRelief({
        recipient_phone: familyContact?.phone ?? null,
        message: relief.formatted_message,
        recipient_role: familyContact?.phone ? "family" : "self",
      });
      if (result.status === "sent") {
        setPushState({ kind: "sent" });
      } else if (result.status === "key_not_set_fallback") {
        setPushState({ kind: "keyNotSet", detail: result.detail });
      } else {
        setPushState({ kind: "error", detail: result.detail });
      }
    } catch (error) {
      setPushState({ kind: "error", detail: describeError(error) });
    }
  }, [familyContact, pushState.kind, relief.formatted_message]);

  const sendLabel =
    pushState.kind === "sending" ? strings.reliefSending : strings.reliefCloudPush;

  return (
    <section
      aria-labelledby="wa-relief-title"
      className="animate-kavach-enter rounded-2xl border border-[#BBF7D0] bg-[#ECFDF3] p-4 sm:p-5"
    >
      <header className="flex items-center gap-3">
        <MessageCircle aria-hidden="true" className="h-6 w-6 shrink-0 text-[#16A34A]" />
        <h3 id="wa-relief-title" className="text-lg font-semibold text-[#14532D]">
          {relief.title}
        </h3>
      </header>

      <p
        className={`mt-4 border-l-2 ${ACCENT_BORDER[risk]} bg-white/60 py-2 pl-3 text-base font-semibold leading-relaxed text-[#334155]`}
      >
        {relief.reassurance_line}
      </p>

      <dl className="mt-4 flex flex-col gap-3">
        <div>
          <dt className="text-sm font-medium text-ink/60">
            {strings.reliefTypeLabel[risk]}
          </dt>
          <dd className="text-base leading-relaxed text-ink">{relief.scam_type}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-ink/60">
            {strings.reliefReasonLabel[risk]}
          </dt>
          <dd className="text-base leading-relaxed text-ink">{relief.why_fake}</dd>
        </div>
      </dl>

      <details className="mt-4 rounded-xl border border-whatsapp-border bg-white p-4">
        <summary className="cursor-pointer text-base font-medium text-ink">
          {strings.reliefViewFull}
        </summary>
        <p className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-ink/80">
          {relief.formatted_message}
        </p>
      </details>

      <div className="mt-5 flex flex-col gap-3">
        <a
          href={relief.wa_self_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 text-base font-semibold text-white transition-colors hover:bg-[#15803D]"
        >
          <MessageCircle aria-hidden="true" className="h-5 w-5" />
          {strings.reliefSendToMy}
        </a>

        {familyContact ? (
          <a
            href={relief.wa_family_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#86EFAC] bg-white px-4 text-base font-semibold text-[#15803D] transition-colors hover:bg-[#F0FDF4]"
          >
            <Send aria-hidden="true" className="h-5 w-5" />
            {strings.reliefAlertName(familyContact.name || strings.family)}
          </a>
        ) : (
          <button
            type="button"
            onClick={onRequestFamilyContact}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink underline decoration-hairline underline-offset-4 transition-colors hover:bg-canvas"
          >
            {strings.reliefAddFamily}
          </button>
        )}

        <div className="flex flex-row items-stretch gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-white px-2 text-xs font-medium text-ink transition-colors hover:bg-canvas sm:text-sm"
          >
            {copyState === "copied" ? (
              <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-safe" />
            ) : (
              <Copy aria-hidden="true" className="h-4 w-4 shrink-0" />
            )}
            {copyState === "copied" ? strings.reliefCopied : strings.reliefCopyNote}
          </button>

          <button
            type="button"
            onClick={handleAutoPush}
            disabled={pushState.kind === "sending"}
            className="inline-flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-hairline bg-white px-2 text-xs font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
          >
            <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
            {sendLabel}
          </button>
        </div>

        {copyState === "failed" ? (
          <p className="flex items-start gap-2 text-base text-danger" role="status">
            <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            {strings.reliefCopyFailed}
          </p>
        ) : null}

        {pushState.kind === "keyNotSet" ? (
          <p className="text-base leading-relaxed text-ink/70" role="status">
            {strings.reliefKeyNotSet}
          </p>
        ) : null}

        {pushState.kind === "sent" ? (
          <p className="text-base font-medium text-safe" role="status">
            {strings.reliefSentAuto}
          </p>
        ) : null}

        {pushState.kind === "error" ? (
          <p className="text-base leading-relaxed text-danger" role="status">
            {strings.reliefPushError}
          </p>
        ) : null}

        <p className="flex items-center gap-1 text-sm text-ink/50">
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          {strings.reliefOpensNote}
        </p>
      </div>
    </section>
  );
}
