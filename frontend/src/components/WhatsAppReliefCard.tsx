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
import type { AnalyzeResponse } from "../types/shield";

type PushState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "keyNotSet"; detail: string }
  | { kind: "error"; detail: string };

type CopyState = "idle" | "copied" | "failed";

interface WhatsAppReliefCardProps {
  response: AnalyzeResponse;
  familyContact: FamilyContact | null;
  onRequestFamilyContact: () => void;
}

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "Unknown error.";
}

export function WhatsAppReliefCard({
  response,
  familyContact,
  onRequestFamilyContact,
}: WhatsAppReliefCardProps) {
  const relief = response.whatsapp_relief;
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

  const sendLabel = pushState.kind === "sending" ? "Sending…" : "Auto-Push via WhatsApp Cloud";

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

      <p className="mt-4 border-l-2 border-[#E5951A] bg-white/60 py-2 pl-3 text-base font-semibold leading-relaxed text-[#334155]">
        {relief.reassurance_line}
      </p>

      <dl className="mt-4 flex flex-col gap-3">
        <div>
          <dt className="text-sm font-medium text-ink/60">Type of scam</dt>
          <dd className="text-base leading-relaxed text-ink">{relief.scam_type}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-ink/60">Why it is fake</dt>
          <dd className="text-base leading-relaxed text-ink">{relief.why_fake}</dd>
        </div>
      </dl>

      <details className="mt-4 rounded-xl border border-whatsapp-border bg-white p-4">
        <summary className="cursor-pointer text-base font-medium text-ink">
          View full WhatsApp text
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
          Send Relief Note to My WhatsApp
        </a>

        {familyContact ? (
          <a
            href={relief.wa_family_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#86EFAC] bg-white px-4 text-base font-semibold text-[#15803D] transition-colors hover:bg-[#F0FDF4]"
          >
            <Send aria-hidden="true" className="h-5 w-5" />
            {`Alert ${familyContact.name || "Family"} on WhatsApp`}
          </a>
        ) : (
          <button
            type="button"
            onClick={onRequestFamilyContact}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink underline decoration-hairline underline-offset-4 transition-colors hover:bg-canvas"
          >
            Add family number for 1-tap alert
          </button>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas"
          >
            {copyState === "copied" ? (
              <Check aria-hidden="true" className="h-5 w-5 text-safe" />
            ) : (
              <Copy aria-hidden="true" className="h-5 w-5" />
            )}
            {copyState === "copied" ? "Copied" : "Copy Relief Note"}
          </button>

          <button
            type="button"
            onClick={handleAutoPush}
            disabled={pushState.kind === "sending"}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send aria-hidden="true" className="h-5 w-5" />
            {sendLabel}
          </button>
        </div>

        {copyState === "failed" ? (
          <p className="flex items-start gap-2 text-base text-danger" role="status">
            <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
            Could not copy automatically. Press and hold the text above to copy it.
          </p>
        ) : null}

        {pushState.kind === "keyNotSet" ? (
          <p className="text-base leading-relaxed text-ink/70" role="status">
            WhatsApp Cloud API key not set — use the 1-tap WhatsApp buttons above.
          </p>
        ) : null}

        {pushState.kind === "sent" ? (
          <p className="text-base font-medium text-safe" role="status">
            Sent automatically via WhatsApp Cloud.
          </p>
        ) : null}

        {pushState.kind === "error" ? (
          <p className="text-base leading-relaxed text-danger" role="status">
            Automatic WhatsApp sending is unavailable right now. You can still
            open WhatsApp with the prepared message.
          </p>
        ) : null}

        <p className="flex items-center gap-1 text-sm text-ink/50">
          <ExternalLink aria-hidden="true" className="h-4 w-4" />
          Opens WhatsApp with the message ready for you to review and send.
        </p>
      </div>
    </section>
  );
}
