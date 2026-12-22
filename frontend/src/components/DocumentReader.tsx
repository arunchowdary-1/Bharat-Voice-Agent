"use client";

import { useState } from "react";
import type { Caseworker } from "@/hooks/useCaseworker";
import { readDocument, type Found } from "@/lib/docreader";
import { fieldLabel } from "@/lib/types";

export default function DocumentReader({ cw }: { cw: Caseworker }) {
  const [found, setFound] = useState<Found | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const read = async (file: File) => {
    setFound(null);
    setNote("");
    setProgress(0);
    try {
      const details = await readDocument(file, setProgress);
      if (Object.keys(details).length) setFound(details);
      else setNote("I could not find any details. Try a clearer, straight photo, or type them yourself.");
    } catch (err) {
      console.error(err);
      setNote("The document could not be read. Check your internet connection and try a JPG or PNG photo.");
    }
    setProgress(null);
  };

  const save = async () => {
    if (!found) return;
    const ok = await cw.saveDetails(found);
    setNote(ok ? "Saved to your profile." : "Could not save. Please try again.");
    if (ok) setFound(null);
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">Fill details from a certificate</p>
        <p className="text-xs text-muted">Choose a photo of an income, caste or disability certificate. It is read on this device and is not uploaded. Do not use your Aadhaar card.</p>
      </div>
      <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Certificate photo" disabled={progress !== null}
        onChange={e => { const file = e.target.files?.[0]; if (file) read(file); e.target.value = ""; }}
        className="block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-dark" />
      {progress !== null && <p role="status" className="text-sm text-muted">Reading… {progress}%</p>}
      {found && (
        <div className="space-y-2 rounded-lg bg-accent-soft p-3">
          <p className="text-sm font-semibold">Check these before saving. Photos can be read wrongly.</p>
          {Object.entries(found).map(([key, value]) => (
            <label key={key} className="flex items-center gap-3 text-sm">
              <span className="w-40 shrink-0">{fieldLabel(key)}</span>
              <input className="field" value={value} onChange={e => setFound({ ...found, [key]: e.target.value })} />
            </label>
          ))}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" onClick={save}>Save these</button>
            <button type="button" className="btn btn-secondary" onClick={() => setFound(null)}>Discard</button>
          </div>
        </div>
      )}
      {note && <p role="status" className="text-sm text-muted">{note}</p>}
    </div>
  );
}
