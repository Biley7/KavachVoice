/**
 * Recent Safety & Relief Notes.
 *
 * A small, device-local history of previously generated relief notes. Opening
 * one never re-runs analysis and never replays spoken guidance — it simply
 * reopens the saved message so it can be copied or shared again.
 */

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Copy, History, MessageCircle, Trash2 } from "lucide-react";

import type { RecentRelief } from "../hooks/useFamilyContact";
import type { RiskLevel } from "../types/shield";

const RISK_META: Record<RiskLevel, { label: string; className: string }> = {
  RED: { label: "SCAM ALERT", className: "bg-danger text-white" },
  AMBER: { label: "PAUSE & VERIFY", className: "bg-warning text-white" },
  GREEN: { label: "LIKELY SAFE", className: "bg-safe text-white" },
};

function formatTimestamp(value: number): string {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return "";
  }
}

interface RecentReliefNotesProps {
  recentReliefs: RecentRelief[];
  onClear: () => void;
}

export function RecentReliefNotes({
  recentReliefs,
  onClear,
}: RecentReliefNotesProps) {
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  if (recentReliefs.length === 0) {
    return null;
  }

  const handleCopy = async (entry: RecentRelief) => {
    if (!navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(entry.formattedMessage);
      setCopiedId(entry.id);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedId(null);
      }, 2000);
    } catch {
      // Clipboard unavailable — the text is still visible to copy manually.
    }
  };

  return (
    <section className="rounded-2xl border border-hairline bg-white">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-base font-semibold text-ink">
          <History aria-hidden="true" className="h-5 w-5 text-ink/60" />
          {`Recent Safety & Relief Notes (${recentReliefs.length})`}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-5 w-5 shrink-0 text-ink/60 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open ? (
        <div className="border-t border-hairline px-4 pb-4 pt-3">
          <p className="text-sm leading-relaxed text-ink/60">
            Saved on this device. These are previously generated notes, not new
            checks.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {recentReliefs.map((entry) => {
              const meta = RISK_META[entry.riskLevel];
              const isExpanded = expandedId === entry.id;
              return (
                <li
                  key={entry.id}
                  className="rounded-xl border border-hairline bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide ${meta.className}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-base font-semibold text-ink">
                      {entry.scamLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-base leading-relaxed text-ink/80">
                    {entry.headline}
                  </p>
                  <p className="mt-1 text-sm text-ink/50">
                    {formatTimestamp(entry.timestamp)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : entry.id)
                      }
                      aria-expanded={isExpanded}
                      className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-hairline bg-white px-3 text-base font-medium text-ink transition-colors hover:bg-canvas"
                    >
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                      {isExpanded ? "Hide note" : "View saved note"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(entry)}
                      className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-hairline bg-white px-3 text-base font-medium text-ink transition-colors hover:bg-canvas"
                    >
                      {copiedId === entry.id ? (
                        <Check aria-hidden="true" className="h-4 w-4 text-safe" />
                      ) : (
                        <Copy aria-hidden="true" className="h-4 w-4" />
                      )}
                      {copiedId === entry.id ? "Copied" : "Copy"}
                    </button>
                    {entry.waSelfUrl ? (
                      <a
                        href={entry.waSelfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-whatsapp bg-white px-3 text-base font-medium text-whatsapp transition-colors hover:bg-whatsapp-surface"
                      >
                        <MessageCircle aria-hidden="true" className="h-4 w-4" />
                        Open in WhatsApp
                      </a>
                    ) : null}
                  </div>

                  {isExpanded ? (
                    <p className="mt-3 whitespace-pre-wrap rounded-lg border border-hairline bg-white p-3 text-base leading-relaxed text-ink/80">
                      {entry.formattedMessage}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={onClear}
            className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-lg border border-hairline px-3 text-base font-medium text-ink/70 transition-colors hover:bg-canvas"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            Clear recent notes
          </button>
        </div>
      ) : null}
    </section>
  );
}
