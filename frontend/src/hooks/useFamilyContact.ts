/**
 * Device-local persistence for the trusted family contact and the last few
 * relief notes.
 *
 * Everything lives in `localStorage` and nothing is ever uploaded on its own.
 * All storage access is defensive: unreadable, malformed, or unavailable
 * storage degrades to in-memory state instead of crashing the app.
 */

import { useCallback, useEffect, useState } from "react";

import type { RiskLevel } from "../types/shield";

const CONTACT_KEY = "kavachvoice_family_contact";
const RECENT_KEY = "kavachvoice_recent_relief";
const MAX_RECENT = 3;
const MAX_NAME_LENGTH = 60;

export interface FamilyContact {
  name: string;
  phone: string;
}

export interface RecentRelief {
  id: string;
  timestamp: number;
  riskLevel: RiskLevel;
  scamLabel: string;
  headline: string;
  formattedMessage: string;
  waSelfUrl: string;
}

export type RecentReliefInput = Omit<RecentRelief, "id" | "timestamp">;

export type SaveContactResult = { ok: true } | { ok: false; error: string };

export interface UseFamilyContactApi {
  familyContact: FamilyContact | null;
  saveFamilyContact: (contact: FamilyContact) => SaveContactResult;
  clearFamilyContact: () => void;
  recentReliefs: RecentRelief[];
  addRecentRelief: (input: RecentReliefInput) => void;
  clearRecentReliefs: () => void;
}

const NAME_REQUIRED_ERROR = "Please enter a name, for example Son or Daughter.";
const PHONE_INVALID_ERROR =
  "Enter a valid 10-digit Indian mobile number (for example 9876543210).";

/** Normalize loose user input into a 10-digit Indian mobile number. */
export function normalizeIndianMobile(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  let national = digits;
  if (national.length === 12 && national.startsWith("91")) {
    national = national.slice(2);
  } else if (national.length === 11 && national.startsWith("0")) {
    national = national.slice(1);
  }
  if (national.length !== 10) {
    return null;
  }
  if (!/^[6-9]\d{9}$/.test(national)) {
    return null;
  }
  return national;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    // Touch the store so Safari private mode / disabled storage throws here.
    const probe = "__kavachvoice_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson(key: string): unknown {
  const storage = getStorage();
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked — in-memory state still works this session.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readContact(): FamilyContact | null {
  const parsed = readJson(CONTACT_KEY);
  if (!isRecord(parsed)) {
    return null;
  }
  const name = typeof parsed.name === "string" ? parsed.name.trim() : "";
  const phoneRaw = typeof parsed.phone === "string" ? parsed.phone : "";
  const phone = normalizeIndianMobile(phoneRaw);
  if (!name || !phone) {
    return null;
  }
  return { name: name.slice(0, MAX_NAME_LENGTH), phone };
}

const RISK_LEVELS: readonly RiskLevel[] = ["RED", "AMBER", "GREEN"];

function readRecent(): RecentRelief[] {
  const parsed = readJson(RECENT_KEY);
  if (!Array.isArray(parsed)) {
    return [];
  }
  const entries: RecentRelief[] = [];
  for (const item of parsed) {
    if (!isRecord(item)) {
      continue;
    }
    const { id, timestamp, riskLevel, scamLabel, headline, formattedMessage, waSelfUrl } =
      item;
    if (
      typeof id !== "string" ||
      typeof timestamp !== "number" ||
      typeof riskLevel !== "string" ||
      !RISK_LEVELS.includes(riskLevel as RiskLevel) ||
      typeof scamLabel !== "string" ||
      typeof headline !== "string" ||
      typeof formattedMessage !== "string" ||
      typeof waSelfUrl !== "string"
    ) {
      continue;
    }
    entries.push({
      id,
      timestamp,
      riskLevel: riskLevel as RiskLevel,
      scamLabel,
      headline,
      formattedMessage,
      waSelfUrl,
    });
    if (entries.length >= MAX_RECENT) {
      break;
    }
  }
  return entries;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useFamilyContact(): UseFamilyContactApi {
  const [familyContact, setFamilyContact] = useState<FamilyContact | null>(() =>
    readContact(),
  );
  const [recentReliefs, setRecentReliefs] = useState<RecentRelief[]>(() =>
    readRecent(),
  );

  useEffect(() => {
    if (familyContact) {
      writeJson(CONTACT_KEY, familyContact);
    }
  }, [familyContact]);

  useEffect(() => {
    writeJson(RECENT_KEY, recentReliefs);
  }, [recentReliefs]);

  const saveFamilyContact = useCallback(
    (contact: FamilyContact): SaveContactResult => {
      const name = contact.name.trim().slice(0, MAX_NAME_LENGTH);
      if (!name) {
        return { ok: false, error: NAME_REQUIRED_ERROR };
      }
      const phone = normalizeIndianMobile(contact.phone);
      if (!phone) {
        return { ok: false, error: PHONE_INVALID_ERROR };
      }
      setFamilyContact({ name, phone });
      return { ok: true };
    },
    [],
  );

  const clearFamilyContact = useCallback(() => {
    setFamilyContact(null);
    const storage = getStorage();
    try {
      storage?.removeItem(CONTACT_KEY);
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  const addRecentRelief = useCallback((input: RecentReliefInput) => {
    setRecentReliefs((prev) => {
      const signature = `${input.riskLevel}|${input.formattedMessage}`;
      const head = prev[0];
      if (head && `${head.riskLevel}|${head.formattedMessage}` === signature) {
        // Same response re-delivered by a rerender — keep the original entry.
        return prev;
      }
      const entry: RecentRelief = {
        ...input,
        id: makeId(),
        timestamp: Date.now(),
      };
      return [entry, ...prev].slice(0, MAX_RECENT);
    });
  }, []);

  const clearRecentReliefs = useCallback(() => {
    setRecentReliefs([]);
    const storage = getStorage();
    try {
      storage?.removeItem(RECENT_KEY);
    } catch {
      // Ignore blocked storage.
    }
  }, []);

  return {
    familyContact,
    saveFamilyContact,
    clearFamilyContact,
    recentReliefs,
    addRecentRelief,
    clearRecentReliefs,
  };
}
