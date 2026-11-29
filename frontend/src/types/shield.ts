/** Shared API contracts mirroring the FastAPI Pydantic schemas. */

export type IntegrationStatus = "configured" | "key not set";

export interface HealthResponse {
  status: "ok";
  service: string;
  offline_shield_ready: boolean;
  llm_deep_check: IntegrationStatus;
  whatsapp_auto_push: IntegrationStatus;
}

// --- Shared literal unions -------------------------------------------------

export type LanguageCode = "auto" | "en-IN" | "hi-IN" | "bn-IN";

export type ResolvedLanguage = "en-IN" | "hi-IN" | "bn-IN";

export type RiskLevel = "RED" | "AMBER" | "GREEN";

export type InputMode =
  | "voice_describe"
  | "speakerphone_live"
  | "fallback_card"
  | "demo";

export type FallbackCardType = "police_threat" | "payment_link" | "otp_kyc";

// --- POST /api/analyze -----------------------------------------------------

export interface AnalyzeRequest {
  transcript?: string;
  language?: LanguageCode;
  confidence?: number;
  input_mode?: InputMode;
  failed_attempts?: number;
  fallback_card?: FallbackCardType | null;
  family_name?: string | null;
  family_phone?: string | null;
}

export interface TriggerHighlight {
  label: string;
  matched_phrase: string;
  severity: "high" | "medium";
}

export interface WhatsAppReliefPayload {
  title: string;
  reassurance_line: string;
  scam_type: string;
  why_fake: string;
  action_steps: string[];
  formatted_message: string;
  wa_self_url: string;
  wa_family_url: string;
}

export interface AnalyzeResponse {
  risk_level: RiskLevel;
  risk_score: number;
  scam_category: string;
  scam_label: string;
  detected_language: ResolvedLanguage;
  headline: string;
  explanation: string;
  action_steps: string[];
  spoken_reply: string;
  matched_signals: TriggerHighlight[];
  extracted_amount: string | null;
  needs_clarification: boolean;
  clarification_question: string | null;
  show_fallback_cards: boolean;
  engine_mode: string;
  llm_status: string;
  whatsapp_relief: WhatsAppReliefPayload;
}

// --- POST /api/whatsapp/send -----------------------------------------------

export type WhatsAppRecipientRole = "self" | "family";

export type WhatsAppSendStatus =
  | "sent"
  | "key_not_set_fallback"
  | "provider_error_fallback";

export interface WhatsAppSendRequest {
  recipient_phone?: string | null;
  message: string;
  recipient_role?: WhatsAppRecipientRole;
}

export interface WhatsAppSendResponse {
  status: WhatsAppSendStatus;
  detail: string;
  wa_url: string;
}

// --- POST /api/report-1930 -------------------------------------------------

export interface Report1930Request {
  transcript: string;
  scam_category: string;
  scam_label: string;
  language?: ResolvedLanguage;
  demanded_amount?: string | null;
  caller_info?: string | null;
}

export interface Report1930Response {
  helpline_number: string;
  portal_url: string;
  incident_timestamp_ist: string;
  scam_category_label: string;
  demanded_amount: string;
  incident_summary: string;
  spoken_readback_script: string;
  checklist: string[];
}
