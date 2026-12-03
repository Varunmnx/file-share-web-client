import { useEffect, useState } from "react";

export type PreviewKind = "image" | "video" | "audio" | "pdf" | "text";

const EXTENSION_MIME_MAP: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
  bmp: "image/bmp",
  ico: "image/x-icon",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  ogv: "video/ogg",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  pdf: "application/pdf",
  txt: "text/plain",
  log: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  json: "application/json",
  xml: "application/xml",
  yaml: "text/yaml",
  yml: "text/yaml",
  toml: "text/plain",
  js: "text/javascript",
  jsx: "text/javascript",
  ts: "text/typescript",
  tsx: "text/typescript",
  css: "text/css",
  html: "text/html",
  py: "text/x-python",
  rs: "text/rust",
};

const MAX_TEXT_PREVIEW_BYTES = 512 * 1024; // 512 KiB

/** Resolve a specific MIME type using the filename extension when generic. */
export function inferMimeType(mimeType: string | undefined, filename: string): string {
  const normalized = (mimeType || "").split(";")[0].trim().toLowerCase();
  if (normalized && normalized !== "application/octet-stream") {
    return normalized;
  }
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  return EXTENSION_MIME_MAP[ext] || normalized || "application/octet-stream";
}

/** Determine how a file can be previewed in the browser, or null if unsupported. */
export function getPreviewKind(mimeType: string | undefined, filename: string): PreviewKind | null {
  const mime = inferMimeType(mimeType, filename);
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf") return "pdf";
  if (
    mime.startsWith("text/") ||
    mime === "application/json" ||
    mime === "application/xml" ||
    mime === "application/javascript" ||
    mime === "application/typescript"
  ) {
    return "text";
  }
  return null;
}

/** Return true if the file can be rendered inline by MediaPreview. */
export function isPreviewableMedia(mimeType: string | undefined, filename: string): boolean {
  return getPreviewKind(mimeType, filename) !== null;
}

export interface MediaPreviewProps {
  src?: string;
  blob?: Blob;
  filename: string;
  mimeType?: string;
  maxHeight?: number;
}

/**
 * Renders an inline preview for browser-displayable media (images, video,
 * audio, PDFs, and plain text/code). Returns null for non-previewable files.
 */
export default function MediaPreview({
  src,
  blob,
  filename,
  mimeType,
  maxHeight = 420,
}: MediaPreviewProps) {
  const resolvedMime = inferMimeType(mimeType, filename);
  const kind = getPreviewKind(resolvedMime, filename);
  const [mediaUrl, setMediaUrl] = useState<string>(src || "");
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textTruncated, setTextTruncated] = useState(false);

  useEffect(() => {
    if (!kind) {
      setMediaUrl("");
      return;
    }

    if (blob && (kind !== "text" || !src)) {
      const typedBlob =
        blob.type === resolvedMime ? blob : new Blob([blob], { type: resolvedMime });
      const objectUrl = URL.createObjectURL(typedBlob);
      setMediaUrl(objectUrl);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    }

    setMediaUrl(src || "");
  }, [blob, src, resolvedMime, kind]);

  useEffect(() => {
    if (kind !== "text") {
      setTextContent(null);
      setTextTruncated(false);
      return;
    }

    let cancelled = false;
    const loadText = async () => {
      try {
        let sourceBlob = blob;
        if (!sourceBlob && src) {
          const res = await fetch(src);
          sourceBlob = await res.blob();
        }
        if (!sourceBlob || cancelled) return;

        const truncated = sourceBlob.size > MAX_TEXT_PREVIEW_BYTES;
        const slice = truncated ? sourceBlob.slice(0, MAX_TEXT_PREVIEW_BYTES) : sourceBlob;
        const text = await slice.text();
        if (!cancelled) {
          setTextContent(text);
          setTextTruncated(truncated);
        }
      } catch {
        if (!cancelled) setTextContent(null);
      }
    };

    loadText();
    return () => {
      cancelled = true;
    };
  }, [blob, src, kind]);

  if (!kind) return null;

  const downloadHref = mediaUrl || src;

  return (
    <div className="media-preview">
      <div className="media-preview-header">
        <span className="media-preview-label">Preview</span>
        <div className="media-preview-actions">
          <span className="media-preview-mime">{resolvedMime}</span>
          {downloadHref && (
            <a
              href={downloadHref}
              download={filename}
              className="media-preview-download"
            >
              Download
            </a>
          )}
        </div>
      </div>

      <div className="media-preview-body">
        {kind === "image" && mediaUrl && (
          <img
            src={mediaUrl}
            alt={filename}
            className="media-preview-img"
            style={{ maxHeight }}
          />
        )}

        {kind === "video" && mediaUrl && (
          <video
            src={mediaUrl}
            controls
            playsInline
            preload="metadata"
            className="media-preview-video"
            style={{ maxHeight }}
          />
        )}

        {kind === "audio" && mediaUrl && (
          <audio
            src={mediaUrl}
            controls
            preload="metadata"
            className="media-preview-audio"
          />
        )}

        {kind === "pdf" && mediaUrl && (
          <iframe
            src={mediaUrl}
            title={filename}
            className="media-preview-pdf"
            style={{ height: Math.max(320, maxHeight) }}
          />
        )}

        {kind === "text" && textContent !== null && (
          <div className="media-preview-text-wrap" style={{ maxHeight }}>
            <pre className="media-preview-text">
              <code>{textContent}</code>
            </pre>
            {textTruncated && (
              <p className="media-preview-truncated">
                Preview truncated to 512 KB — save the file to view the full contents.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
