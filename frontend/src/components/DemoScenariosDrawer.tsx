/**
 * Mic-less demo scenario drawer.
 *
 * Each card is an input to the *real* analysis engine — selecting one calls the
 * same `analyzeSpeech()` path used by the microphone flow. No verdict, signal,
 * relief message, or 1930 script is fabricated here.
 */

import { useState } from "react";
import { ChevronDown, FlaskConical } from "lucide-react";

import { DEMO_SCENARIOS, type DemoScenario } from "../data/demoScenarios";

const LANGUAGE_LABELS: Record<string, string> = {
  auto: "Auto detect",
  "en-IN": "English",
  "hi-IN": "हिंदी",
  "bn-IN": "বাংলা",
};

function preview(transcript: string): string {
  const single = transcript.replace(/\s+/g, " ").trim();
  return single.length > 110 ? `${single.slice(0, 110)}…` : single;
}

interface DemoScenariosDrawerProps {
  busy: boolean;
  disabled: boolean;
  onSelect: (scenario: DemoScenario) => void;
}

export function DemoScenariosDrawer({
  busy,
  disabled,
  onSelect,
}: DemoScenariosDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-hairline bg-white">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2 text-base font-semibold text-ink">
          <FlaskConical aria-hidden="true" className="h-5 w-5 text-ink/60" />
          Try Demo Scenarios (No Mic Needed)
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
          <p className="text-base leading-relaxed text-ink/70">
            Each scenario is checked by the real engine, so what you see is the
            actual result.
          </p>
          <ul className="mt-3 flex flex-col gap-3">
            {DEMO_SCENARIOS.map((scenario) => (
              <li key={scenario.id}>
                <button
                  type="button"
                  disabled={busy || disabled}
                  onClick={() => onSelect(scenario)}
                  className="flex min-h-20 w-full flex-col gap-2 rounded-xl border border-hairline bg-canvas p-4 text-left transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-ink">
                      {scenario.label}
                    </span>
                    <span className="rounded-full border border-hairline bg-white px-2 py-0.5 text-sm text-ink/60">
                      {LANGUAGE_LABELS[scenario.language] ?? scenario.language}
                    </span>
                  </span>
                  <span className="text-base leading-relaxed text-ink/70">
                    {preview(scenario.transcript)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
