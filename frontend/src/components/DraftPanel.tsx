"use client";

import { useState } from "react";
import { Download, ExternalLink, Bookmark } from "lucide-react";
import DocumentReader from "@/components/DocumentReader";
import ProfileForm from "@/components/ProfileForm";
import type { Caseworker } from "@/hooks/useCaseworker";
import { downloadDraftPdf } from "@/lib/api";
import { buildBookmarklet } from "@/lib/bookmarklet";

const STEPS = ["Documents", "Review details", "Finish"];

export default function DraftPanel({ cw }: { cw: Caseworker }) {
  const [note, setNote] = useState("");
  const { currentStageIndex: step, draftStages, isProcessing } = cw;
  const scheme = [...cw.schemes, ...cw.catalogue].find(s => s.id === cw.activeSchemeId);
  const bookmarklet = buildBookmarklet(cw.userProfile);

  return (
    <section aria-label="Application draft" className="card space-y-4 p-4 sm:p-5">
      <div>
        <h3 className="font-bold">{scheme?.title ?? "Application draft"}</h3>
        <ol className="mt-3 flex gap-2">
          {draftStages.map((_, i) => (
            <li key={i} className="flex-1 space-y-1">
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`} />
              <span className={`text-xs ${i === step ? "font-semibold" : "text-muted"}`}>{STEPS[i] ?? `Step ${i + 1}`}</span>
            </li>
          ))}
        </ol>
      </div>

      {step === 0 && <DocumentReader cw={cw} />}

      {step === 1 && <ProfileForm cw={cw} />}

      {step === 2 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => downloadDraftPdf(cw.activeSchemeId).catch(() => setNote("Could not create the PDF. Please try again."))}>
              <Download className="h-4 w-4" /> Download draft PDF
            </button>
            <a className="btn btn-secondary" href={scheme?.source_url || "https://pmkisan.gov.in/"} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" /> Official portal
            </a>
            {/* React blocks javascript: links, so set it on the element */}
            <a className="btn btn-secondary cursor-move" ref={el => { el?.setAttribute("href", bookmarklet); }}
              onClick={e => { e.preventDefault(); setNote("Drag this to your bookmarks bar (Ctrl+Shift+O), then click it on the official form page."); }}>
              <Bookmark className="h-4 w-4" /> Autofill bookmark
            </a>
          </div>
          {note && <p role="status" className="text-sm text-muted">{note}</p>}
          <button type="button" disabled={isProcessing} onClick={cw.finaliseDraft} className="btn btn-primary w-full">Finalise draft</button>
        </div>
      )}

      <div className="flex justify-end border-t border-line pt-3">
        <button type="button" disabled={isProcessing} onClick={cw.nextStage} className="btn btn-primary">
          {step + 1 < draftStages.length ? "Next step" : "Close draft"}
        </button>
      </div>
    </section>
  );
}
