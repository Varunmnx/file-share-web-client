/**
 * Recipient API — unauthenticated endpoints for viewing and claiming one-time files.
 */

import api, { API_BASE_URL } from "./client";

export interface TransferInfo {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes?: number;
  has_password: boolean;
  expires_at: number;
  status: string;
}

export interface AccessResult {
  download_url: string;
  blob: Blob;
  mime_type: string;
  filename: string;
  expires_at: number;
}

/** Fetch transfer metadata (file name, size, expiry). */
export async function getTransferInfo(token: string): Promise<TransferInfo> {
  const { data } = await api.get<{
    filename: string;
    size: number;
    compression: string;
    content_type: string;
    expires_at?: number;
  }>(`/api/files/${token}`);

  return {
    id: token,
    filename: data.filename,
    mime_type: data.content_type || "application/octet-stream",
    size_bytes: data.size,
    has_password: false,
    expires_at: data.expires_at || 0,
    status: "READY",
  };
}

/** Verify password stub (one-time files are token-gated). */
export async function verifyPassword(
  _token: string,
  _password: string
): Promise<string> {
  return "grant_token";
}

/** Claim one-time download via POST and stream into a local Blob URL. */
export async function claimAccess(
  token: string,
  _grantToken?: string
): Promise<AccessResult> {
  const response = await fetch(`${API_BASE_URL}/api/files/${token}/download`, {
    method: "POST",
  });

  if (!response.ok) {
    let message = "Download failed. Please try again.";
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // Ignore non-JSON error bodies
    }
    const err: Error & { status?: number } = new Error(message);
    err.status = response.status;
    throw err;
  }

  let filename = "";
  const disposition = response.headers.get("Content-Disposition");
  if (disposition) {
    const match = disposition.match(/filename="([^"]+)"/i);
    if (match?.[1]) {
      filename = match[1];
    }
  }

  const blob = await response.blob();
  const mimeType =
    blob.type ||
    response.headers.get("Content-Type")?.split(";")[0].trim() ||
    "application/octet-stream";
  const objectUrl = URL.createObjectURL(blob);

  return {
    download_url: objectUrl,
    blob,
    mime_type: mimeType,
    filename,
    expires_at: 0,
  };
}
