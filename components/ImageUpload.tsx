"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { compressPhoto } from "@/lib/photoDraft";

export function ImageUpload({ kind, url, onChange }: { kind: "logo" | "cover"; url: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = kind === "logo" ? "Logo" : "Cover photo";

  async function send(file: File | null) {
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.append("kind", kind);
      if (file) { const blob = await compressPhoto(file); data.append("image", new File([blob], `${kind}.webp`, { type: blob.type })); }
      else data.append("remove", "true");
      const response = await fetch("/api/dealer/images", { method: "POST", body: data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The image could not be saved.");
      onChange(result.url);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "The image could not be saved."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  return (
    <div className={`image-upload ${kind}`}>
      <p>{name}</p>
      <div className="image-upload-frame">{url ? <Image src={url} alt={`Current ${name.toLowerCase()}`} fill sizes="480px" unoptimized /> : <span>No {name.toLowerCase()}</span>}</div>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label={`Choose a ${name.toLowerCase()}`} onChange={(event) => { const file = event.target.files?.[0]; if (file) send(file); }} />
      <div className="button-row"><button type="button" className="button button-outline button-small" disabled={busy} onClick={() => input.current?.click()} aria-label={`${url ? "Replace" : "Upload"} ${name.toLowerCase()}`}>{busy ? "Saving" : url ? "Replace" : "Upload"}</button>{url && <button type="button" className="text-button" disabled={busy} onClick={() => send(null)} aria-label={`Remove ${name.toLowerCase()}`}>Remove</button>}</div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
