// ─────────────────────────────────────────────────────────────────────────────
// Auth
// ─────────────────────────────────────────────────────────────────────────────

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface User {
  id: string;
  email: string;
  plan: "free" | "pro" | "admin" | string;
  created_at: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Usage
// ─────────────────────────────────────────────────────────────────────────────

export interface Usage {
  user_id: string;
  plan: "free" | "pro" | "admin" | string;
  uploads_in_window: number;
  upload_limit: number | null;           // null = Pro unlimited
  window_secs: number;
  active_links: number;                  // currently live (not consumed/expired)
  max_simultaneous_links: number;        // 1 for free, 3 for pro/admin
  simultaneous_allowed: boolean;         // false for free, true for pro/admin
  max_file_bytes: number;                // 50MB free, 1GB pro
  uploads_remaining: number | null;      // null for pro
}

// ─────────────────────────────────────────────────────────────────────────────
// Subscription
// ─────────────────────────────────────────────────────────────────────────────

export interface Subscription {
  user_id: string;
  plan?: string;
  status: "active" | "inactive" | "past_due" | "canceled" | string;
  stripe_subscription_id?: string | null;
  current_period_end?: number | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Transfer
// ─────────────────────────────────────────────────────────────────────────────

export type TransferStatus =
  | "CREATING"
  | "UPLOADING"
  | "PROCESSING"
  | "READY"
  | "CONSUMED"
  | "EXPIRED"
  | "FAILED"
  | "DELETED";

export interface Transfer {
  id: string;
  filename: string;
  mime_type: string;
  declared_size_bytes: number;
  actual_size_bytes?: number;
  status: TransferStatus;
  expires_at: number;
  created_at: number;
  share_url?: string;
}

export interface CreateTransferPayload {
  filename: string;
  mime_type: string;
  declared_size_bytes: number;
  password?: string;
}

export interface CreateTransferResponse {
  id: string;
  raw_token: string;
  share_url: string;
  upload_url_endpoint: string;
  status: TransferStatus;
  expires_at: number;
}

export interface UploadUrlResponse {
  upload_url: string;
  transfer: Transfer;
}

// ─────────────────────────────────────────────────────────────────────────────
// Plans
// ─────────────────────────────────────────────────────────────────────────────

export interface PlanInfo {
  id: string;
  name: string;
  max_file_bytes: number;
  upload_limit_24h: number | null;
  link_ttl_seconds: number;
  single_use_download: boolean;
  price_usd_cents: number;
  price_inr_paise: number;
  price_display: string;
}

export interface PlansResponse {
  plans: PlanInfo[];
}

export type Plan = PlanInfo;

// ─────────────────────────────────────────────────────────────────────────────
// API Error shape
// ─────────────────────────────────────────────────────────────────────────────

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}
