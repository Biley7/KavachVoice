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

/** Compact segmented control for the spoken language. */
export function LanguagePill({
  value,
  onChange,
  disabled = false,
}: LanguagePillProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Spoken language"
      className="flex flex-wrap items-center gap-1 rounded-full border border-hairline bg-white p-1"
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
            className={`min-h-12 rounded-full px-4 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              selected ? "bg-ink text-white" : "text-ink/70 hover:bg-canvas"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
