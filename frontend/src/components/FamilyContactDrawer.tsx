/**
 * Trusted family contact drawer.
 *
 * Stores one contact locally so a relief note can be forwarded with a single
 * tap. The contact is never uploaded on its own and never triggers an automatic
 * message.
 */

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Lock, TriangleAlert, X } from "lucide-react";

import type {
  FamilyContact,
  SaveContactResult,
} from "../hooks/useFamilyContact";
import type { UiStrings } from "../i18n/uiStrings";

interface FamilyContactDrawerProps {
  strings: UiStrings;
  open: boolean;
  onClose: () => void;
  familyContact: FamilyContact | null;
  onSave: (contact: FamilyContact) => SaveContactResult;
  onClear: () => void;
}

export function FamilyContactDrawer({
  strings,
  open,
  onClose,
  familyContact,
  onSave,
  onClear,
}: FamilyContactDrawerProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName(familyContact?.name ?? "");
    setPhone(familyContact?.phone ?? "");
    setError(null);
  }, [open, familyContact]);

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
    nameInputRef.current?.focus();
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onSave({ name, phone });
    if (result.ok) {
      onClose();
      return;
    }
    setError(result.error);
  };

  const handleClear = () => {
    onClear();
    setName("");
    setPhone("");
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-ink/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="family-drawer-title"
        className="mt-6 h-fit w-full max-w-md rounded-2xl border border-hairline bg-white p-5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="family-drawer-title" className="text-xl font-semibold text-ink">
              {strings.familyTitle}
            </h2>
            <p className="mt-1 text-base leading-relaxed text-ink/70">
              {strings.familySubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.familyTitle}
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink transition-colors hover:bg-canvas"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {familyContact ? (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-safe/30 bg-safe/5 px-3 py-2 text-base font-medium text-safe">
            <Check aria-hidden="true" className="h-5 w-5 shrink-0" />
            {`${strings.familySavedPrefix} ${familyContact.name} · ${familyContact.phone}`}
          </p>
        ) : null}

        <form className="mt-5 flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-2">
            <span className="text-base font-medium text-ink">{strings.familyNameLabel}</span>
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={strings.familyNamePlaceholder}
              autoComplete="off"
              className="min-h-12 rounded-lg border border-hairline bg-white px-3 text-base text-ink"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-base font-medium text-ink">
              {strings.familyPhoneLabel}
            </span>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder={strings.familyPhonePlaceholder}
              autoComplete="off"
              className="min-h-12 rounded-lg border border-hairline bg-white px-3 text-base text-ink"
            />
            <span className="text-sm text-ink/60">
              {strings.familyPhoneHint}
            </span>
          </label>

          {error ? (
            <p className="flex items-start gap-2 text-base text-danger" role="alert">
              <TriangleAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-lg bg-ink px-4 text-base font-semibold text-white transition-colors hover:bg-ink/90"
            >
              {familyContact ? strings.familyUpdate : strings.familySave}
            </button>
            {familyContact ? (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex min-h-12 items-center justify-center rounded-lg border border-hairline px-4 text-base font-medium text-ink transition-colors hover:bg-canvas"
              >
                {strings.familyClear}
              </button>
            ) : null}
          </div>
        </form>

        <p className="mt-4 flex items-start gap-2 text-sm text-ink/60">
          <Lock aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          {strings.familyPrivacy}
        </p>
      </div>
    </div>
  );
}
