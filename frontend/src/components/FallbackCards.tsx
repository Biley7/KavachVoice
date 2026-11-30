import { CreditCard, KeyRound, ShieldAlert } from "lucide-react";

import type { UiStrings } from "../i18n/uiStrings";
import type { FallbackCardType } from "../types/shield";

interface FallbackCardsProps {
  strings: UiStrings;
  busy: boolean;
  onSelect: (card: FallbackCardType) => void;
}

const CARD_META: ReadonlyArray<{
  type: FallbackCardType;
  Icon: typeof ShieldAlert;
}> = [
  { type: "police_threat", Icon: ShieldAlert },
  { type: "payment_link", Icon: CreditCard },
  { type: "otp_kyc", Icon: KeyRound },
];

/**
 * Safe alternative when voice recognition is unavailable or failing. Each card
 * asks the Phase 1 backend to classify the situation — no verdict is produced
 * locally.
 */
export function FallbackCards({ strings, busy, onSelect }: FallbackCardsProps) {
  return (
    <section
      aria-labelledby="fallback-heading"
      className="animate-kavach-enter rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs"
    >
      <h2 id="fallback-heading" className="text-lg font-semibold text-ink">
        {strings.fallbackHeading}
      </h2>
      <div className="mt-4 flex flex-col gap-3">
        {CARD_META.map(({ type, Icon }, index) => {
          const copy = strings.fallbackCards[index];
          if (!copy) {
            return null;
          }
          return (
            <button
              key={type}
              type="button"
              disabled={busy}
              onClick={() => onSelect(type)}
              className="flex min-h-20 w-full items-center gap-4 rounded-xl border border-hairline bg-canvas p-4 text-left transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hairline bg-white text-ink">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-lg font-semibold text-ink">
                  {copy.title}
                </span>
                <span className="mt-0.5 block text-base leading-relaxed text-ink/70">
                  {copy.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
