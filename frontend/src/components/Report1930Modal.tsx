/**
 * 1930 National Cyber Crime Helpline reporting modal.
 *
 * The modal only *prepares* a read-aloud script and a checklist. It never
 * contacts the helpline and never submits a government complaint by itself.
 * The script, summary, timestamp and checklist all come straight from
 * `POST /api/report-1930` — nothing is invented on the client.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  PhoneCall,
  RotateCw,
  TriangleAlert,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { generate1930Report } from "../services/api";
import type {
  Report1930Request,
  Report1930Response,
  ResolvedLanguage,
} from "../types/shield";

type FetchState =
  | { kind: "loading" }
  | { kind: "ready"; report: Report1930Response }
  | { kind: "error"; message: string };

type CopyState = "idle" | "copied" | "failed";

interface Report1930ModalProps {
  open: boolean;
  onClose: () => void;
  request: Report1930Request;
  language: ResolvedLanguage;
  soundEnabled: boolean;
  ttsSupported: boolean;
  isSpeaking: boolean;
  speak: (text: string, lang: ResolvedLanguage) => void;
  stopSpeaking: () => void;
}

function describeError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "We could not prepare the 1930 script just now.";
}

export function Report1930Modal({
  open,
  onClose,
  request,
  language,
  soundEnabled,
  ttsSupported,
  isSpeaking,
  speak,
  stopSpeaking,
}: Report1930ModalProps) {
  const [state, setState] = useState<FetchState>({ kind: "loading" });
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  // Read the latest request without re-triggering the fetch on every render.
  const requestRef = useRef(request);
  requestRef.current = request;

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ kind: "loading" });
    try {
      const report = await generate1930Report(requestRef.current, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      setState({ kind: "ready", report });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setState({ kind: "error", message: describeError(error) });
    }
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCopyState("idle");
    void load();
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open, load]);

  // Stop speech and clear the copy timer whenever the modal closes.
  useEffect(() => {
    if (open) {
      return;
    }
    stopSpeaking();
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [open, stopSpeaking]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (!open) {
    return null;
  }

  const report = state.kind === "ready" ? state.report : null;

  const handleCopy = async () => {
    if (!report) {
      return;
    }
    if (!navigator.clipboard?.writeText) {
      setCopyState("failed");
      return;
    }
    try {
      await navigator.clipboard.writeText(report.incident_summary);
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
  };

  const handleReadAloud = () => {
    if (!report) {
      return;
    }
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speak(report.spoken_readback_script, language);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-1930-title"
        className="mt-6 h-fit w-full max-w-md rounded-2xl border border-hairline bg-white p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-canvas text-danger">
              <PhoneCall aria-hidden="true" className="h-6 w-6" />
            </span>
            <div>
              <h2 id="report-1930-title" className="text-xl font-semibold text-ink">
                1930 Cyber Crime Helpline
              </h2>
              <p className="mt-1 text-base leading-relaxed text-ink/70">
                Prepare a script you can read to the operator.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close 1930 reporting panel"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink transition-colors hover:bg-canvas"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <a
            href="tel:1930"
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-base font-semibold text-white transition-colors hover:bg-danger/90"
          >
            <PhoneCall aria-hidden="true" className="h-5 w-5" />
            Call 1930
          </a>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-semibold text-ink transition-colors hover:bg-canvas"
          >
            <ExternalLink aria-hidden="true" className="h-5 w-5" />
            cybercrime.gov.in
          </a>
        </div>

        <p className="mt-3 rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm leading-relaxed text-ink/70">
          Preparing this script does not contact the helpline and does not submit a
          government complaint. You still need to call 1930 yourself.
        </p>

        {state.kind === "loading" ? (
          <p className="mt-4 text-base text-ink/70" role="status">
            Preparing your 1930 script…
          </p>
        ) : null}

        {state.kind === "error" ? (
          <div className="mt-4 rounded-xl border border-danger/40 bg-danger/5 p-4">
            <p className="flex items-start gap-2 text-base font-semibold text-danger">
              <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
              We could not prepare your 1930 script.
            </p>
            <p className="mt-1 text-base leading-relaxed text-ink/70">
              {state.message}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas"
            >
              <RotateCw aria-hidden="true" className="h-4 w-4" />
              Try again
            </button>
          </div>
        ) : null}

        {report ? (
          <div className="mt-4 flex flex-col gap-4">
            <dl className="flex flex-col gap-3 rounded-xl border border-hairline bg-canvas p-4">
              <div>
                <dt className="text-sm font-medium text-ink/60">
                  Script prepared (IST) — not the time of the call
                </dt>
                <dd className="text-base text-ink">{report.incident_timestamp_ist}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-ink/60">Scam category</dt>
                <dd className="text-base text-ink">{report.scam_category_label}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-ink/60">Demanded amount</dt>
                <dd className="text-base text-ink">{report.demanded_amount}</dd>
              </div>
            </dl>

            <div>
              <h3 className="text-base font-semibold text-ink">Incident summary</h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-hairline bg-white p-4 text-base leading-relaxed text-ink/80">
                {report.incident_summary}
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-ink">
                What the operator will hear
              </h3>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-hairline bg-white p-4 text-base leading-relaxed text-ink/80">
                {report.spoken_readback_script}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={handleReadAloud}
                disabled={!ttsSupported || !soundEnabled}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-hairline bg-white px-4 text-base font-medium text-ink transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSpeaking ? (
                  <VolumeX aria-hidden="true" className="h-5 w-5" />
                ) : (
                  <Volume2 aria-hidden="true" className="h-5 w-5" />
                )}
                {isSpeaking ? "Stop Reading" : "Read Script Aloud"}
              </button>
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
                {copyState === "copied" ? "Copied" : "Copy 1930 Summary"}
              </button>
            </div>

            {!ttsSupported ? (
              <p className="text-sm text-ink/60">
                Spoken playback is not available in this browser. You can read the
                script above.
              </p>
            ) : null}
            {ttsSupported && !soundEnabled ? (
              <p className="text-sm text-ink/60">
                Spoken guidance is muted. Turn sound on to hear the script.
              </p>
            ) : null}
            {copyState === "failed" ? (
              <p className="flex items-start gap-2 text-base text-danger" role="status">
                <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                Could not copy automatically. Press and hold the summary above to copy it.
              </p>
            ) : null}

            <div>
              <h3 className="text-base font-semibold text-ink">
                Have this ready when you call
              </h3>
              <ul className="mt-3 flex flex-col gap-2">
                {report.checklist.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 rounded-xl border border-hairline bg-white p-4"
                  >
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 h-5 w-5 shrink-0 text-safe"
                    />
                    <span className="text-base leading-relaxed text-ink">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
