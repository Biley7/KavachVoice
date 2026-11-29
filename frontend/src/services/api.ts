/**
 * API service abstraction.
 *
 * Defaults to same-origin requests ("/api/...") so traffic flows through the
 * Nginx reverse proxy with no CORS configuration. `VITE_API_BASE_URL` is an
 * optional public override for split cloud hosting.
 *
 * Phase 1 keeps `fetchHealth()` unchanged and adds the scam analysis, WhatsApp
 * relief dispatch, and 1930 report contracts. No credentials live in the
 * frontend; optional integrations are resolved server-side.
 */

import type {
  AnalyzeRequest,
  AnalyzeResponse,
  HealthResponse,
  Report1930Request,
  Report1930Response,
  WhatsAppSendRequest,
  WhatsAppSendResponse,
} from "../types/shield";

const rawBaseUrl: unknown = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL: string =
  typeof rawBaseUrl === "string" ? rawBaseUrl.trim().replace(/\/+$/, "") : "";

const HEALTH_ENDPOINT = "/api/health";
const ANALYZE_ENDPOINT = "/api/analyze";
const WHATSAPP_SEND_ENDPOINT = "/api/whatsapp/send";
const REPORT_1930_ENDPOINT = "/api/report-1930";

function buildUrl(path: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

function formatValidationDetail(detail: unknown): string {
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg: unknown }).msg);
        }
        return String(item);
      })
      .join("; ");
  }
  return "";
}

async function describeFailure(response: Response, path: string): Promise<string> {
  const base = `Request to ${path} failed (HTTP ${response.status}).`;
  try {
    const data: unknown = await response.json();
    if (data && typeof data === "object" && "detail" in data) {
      const detail = formatValidationDetail((data as { detail: unknown }).detail);
      if (detail) {
        return `${base} ${detail}`;
      }
    }
  } catch {
    // Non-JSON error body — fall back to the status-only message.
  }
  return base;
}

async function postJson<TResponse>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<TResponse> {
  const response = await fetch(buildUrl(path), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new Error(await describeFailure(response, path));
  }

  return (await response.json()) as TResponse;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(buildUrl(HEALTH_ENDPOINT), {
    method: "GET",
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Health check failed (HTTP ${response.status}).`);
  }

  return (await response.json()) as HealthResponse;
}

/** Classify a transcript and receive a localized relief verdict. */
export async function analyzeSpeech(
  payload: AnalyzeRequest,
  signal?: AbortSignal,
): Promise<AnalyzeResponse> {
  return postJson<AnalyzeResponse>(ANALYZE_ENDPOINT, payload, signal);
}

/** Dispatch a relief message, falling back to a 1-tap WhatsApp share link. */
export async function sendWhatsAppRelief(
  payload: WhatsAppSendRequest,
  signal?: AbortSignal,
): Promise<WhatsAppSendResponse> {
  return postJson<WhatsAppSendResponse>(WHATSAPP_SEND_ENDPOINT, payload, signal);
}

/** Build a read-aloud 1930 cyber-crime reporting script. */
export async function generate1930Report(
  payload: Report1930Request,
  signal?: AbortSignal,
): Promise<Report1930Response> {
  return postJson<Report1930Response>(REPORT_1930_ENDPOINT, payload, signal);
}
