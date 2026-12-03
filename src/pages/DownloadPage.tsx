import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { recipientApi } from "../api";
import type { TransferInfo } from "../api/recipient";
import { LandingNav } from "../components/landing";
import { BrandLoader } from "../components/Spinner";
import MediaPreview, { isPreviewableMedia } from "../components/MediaPreview";
import "./LandingPage.css";
import "./DownloadPage.css";

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return "Unknown size";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate(ts: number): string {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface ClaimedFile {
  objectUrl: string;
  blob: Blob;
  filename: string;
  mimeType: string;
}

export default function DownloadPage() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<TransferInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorType, setErrorType] = useState<"not_found" | "expired" | "general" | null>(null);

  // Password unlock state
  const [password, setPassword] = useState("");
  const [grantToken, setGrantToken] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  // Media / Download state
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [claimed, setClaimed] = useState<ClaimedFile | null>(null);
  const [binaryDownloaded, setBinaryDownloaded] = useState(false);
  const autoClaimedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (claimed?.objectUrl) {
        URL.revokeObjectURL(claimed.objectUrl);
      }
    };
  }, [claimed?.objectUrl]);

  const triggerBrowserDownload = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const fetchClaimedMedia = async (
    shareToken: string,
    meta: TransferInfo,
    grant?: string
  ): Promise<ClaimedFile | null> => {
    setLoadingMedia(true);
    setError("");
    try {
      const res = await recipientApi.claimAccess(shareToken, grant);
      const result: ClaimedFile = {
        objectUrl: res.download_url,
        blob: res.blob,
        filename: res.filename || meta.filename || "file",
        mimeType: res.mime_type || meta.mime_type || "application/octet-stream",
      };
      setClaimed(result);
      return result;
    } catch (err: any) {
      const status = err?.status ?? err?.response?.status;
      if (status === 410) {
        setError("This transfer has expired or has already been viewed (one-time link).");
        setErrorType("expired");
      } else if (status === 409) {
        setError("This file is currently being loaded by another request. Please wait a moment.");
      } else if (status === 403) {
        setError("Password grant expired or invalid. Please re-enter your password.");
        setGrantToken(null);
      } else {
        setError(err?.message ?? err?.response?.data?.error?.message ?? "Unable to load media.");
      }
      return null;
    } finally {
      setLoadingMedia(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setError("No share token provided.");
      setErrorType("not_found");
      setLoading(false);
      return;
    }

    let cancelled = false;
    setClaimed(null);
    setBinaryDownloaded(false);

    const loadInfoAndPreview = async () => {
      setLoading(true);
      setError("");
      setErrorType(null);
      try {
        const data = await recipientApi.getTransferInfo(token);
        if (cancelled) return;
        setInfo(data);
        setLoading(false);

        // Auto-load previewable media by default with no buttons
        if (
          !data.has_password &&
          isPreviewableMedia(data.mime_type, data.filename) &&
          autoClaimedTokenRef.current !== token
        ) {
          autoClaimedTokenRef.current = token;
          await fetchClaimedMedia(token, data);
        }
      } catch (err: any) {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 410) {
          setError("This transfer has expired or has already been viewed (one-time link).");
          setErrorType("expired");
        } else if (status === 404) {
          setError("Transfer not found. The link may be incorrect or has been deleted.");
          setErrorType("not_found");
        } else {
          setError(err?.response?.data?.error?.message ?? "Unable to load transfer info.");
          setErrorType("general");
        }
        setLoading(false);
      }
    };

    loadInfoAndPreview();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !password || !info) return;
    setUnlocking(true);
    setUnlockError("");
    try {
      const grant = await recipientApi.verifyPassword(token, password);
      setGrantToken(grant);
      if (isPreviewableMedia(info.mime_type, info.filename)) {
        await fetchClaimedMedia(token, info, grant);
      }
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 403) {
        setUnlockError("Incorrect password. Please try again.");
      } else if (status === 429) {
        setUnlockError("Too many password attempts. Please wait 1 minute.");
      } else {
        setUnlockError(err?.response?.data?.error?.message ?? "Failed to verify password.");
      }
    } finally {
      setUnlocking(false);
    }
  };

  const handleBinaryDownload = async () => {
    if (!token || !info) return;
    const result = await fetchClaimedMedia(token, info, grantToken || undefined);
    if (result) {
      triggerBrowserDownload(result.objectUrl, result.filename);
      setBinaryDownloaded(true);
    }
  };

  const previewable = info ? isPreviewableMedia(info.mime_type, info.filename) : false;

  return (
    <div className="sl-root">
      <div className="sl-glow" aria-hidden="true" />
      <div className="sl-dots" aria-hidden="true" />

      <LandingNav />

      <main className="sl-main">
        {loading ? (
          <div style={{ padding: "48px 0" }}>
            <BrandLoader size={48} message="Loading shared file…" />
          </div>
        ) : errorType ? (
          <div className="sl-card sl-card--centered">
            <div className="sl-header">
              <h1 className="sl-title">
                {errorType === "expired" ? "Transfer Unavailable" : "Transfer Not Found"}
              </h1>
              <p className="sl-desc">{error}</p>
            </div>
            <div className="sl-actions">
              <Link to="/" className="lp-btn">
                Back to T Share
              </Link>
            </div>
          </div>
        ) : info ? (
          <div className="sl-card">
            <div className="sl-header">
              <h1 className="sl-title">{info.filename}</h1>
              <div className="sl-meta">
                <span>{formatBytes(info.size_bytes)}</span>
                <span className="sl-meta-dot" aria-hidden="true" />
                <span>Expires {formatDate(info.expires_at)}</span>
              </div>
            </div>

            {error && <div className="sl-error-box">{error}</div>}

            {info.has_password && !grantToken ? (
              <form onSubmit={handleUnlock} className="sl-form">
                {unlockError && <div className="sl-error-box">{unlockError}</div>}
                <label className="sl-label" htmlFor="recipient-password">
                  Transfer Password
                </label>
                <input
                  id="recipient-password"
                  type="password"
                  className="sl-input"
                  placeholder="Enter password to unlock…"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                />
                <button
                  type="submit"
                  className="lp-btn"
                  disabled={unlocking || !password}
                  style={{ justifyContent: "center", padding: "11px 18px" }}
                >
                  {unlocking ? "Unlocking…" : "Unlock File"}
                </button>
              </form>
            ) : previewable ? (
              claimed ? (
                <MediaPreview
                  src={claimed.objectUrl}
                  blob={claimed.blob}
                  filename={claimed.filename}
                  mimeType={claimed.mimeType}
                  maxHeight={520}
                />
              ) : loadingMedia ? (
                <div className="sl-preview-loading">
                  <BrandLoader size={38} message="Loading preview…" />
                </div>
              ) : null
            ) : (
              <div className="sl-binary-box">
                <p className="sl-binary-note">
                  {binaryDownloaded
                    ? "Your one-time file download has started."
                    : "Inline preview is not available for this file type."}
                </p>
                {!binaryDownloaded && (
                  <button
                    id="btn-claim-download"
                    type="button"
                    className="lp-btn"
                    disabled={loadingMedia}
                    onClick={handleBinaryDownload}
                  >
                    {loadingMedia ? "Preparing download…" : "Download File"}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
