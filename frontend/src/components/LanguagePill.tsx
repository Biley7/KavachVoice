import type { LanguageCode } from "../types/shield";

const OPTIONS: ReadonlyArray<{ value: LanguageCode; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "hi-IN", label: "हिंदी" },
  { value: "bn-IN", label: "বাংলা" },
  { value: "en-IN", label: "English" },
];

interface LanguagePillProps {
  value: LanguageCode;
  onChange: (value: LanguageCode) => void;
  disabled?: boolean;
}

/** Equal-width segmented control for the spoken language. */
export function LanguagePill({
  value,
  onChange,
  disabled = false,
}: LanguagePillProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Spoken language"
      className="grid w-full grid-cols-4 gap-1 rounded-2xl border border-slate-200/80 bg-slate-200/65 p-1"
    >
      {OPTIONS.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`min-h-11 min-w-0 rounded-xl px-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 ${
              selected
                ? "bg-[#0D253F] font-semibold text-white shadow-xs"
                : "text-slate-700 hover:bg-white/70 hover:text-slate-950"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
