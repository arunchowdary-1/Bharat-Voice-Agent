"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import SchemeStatus from "@/components/SchemeStatus";
import DraftPanel from "@/components/DraftPanel";
import type { Caseworker } from "@/hooks/useCaseworker";
import { CORE_FIELDS, EXTRA_FIELDS } from "@/lib/types";

// Shows **bold** and bullet lines; everything else is plain text
function RichText({ text }: { text: string }) {
  return text.split("\n").map((line, i) => {
    const bullet = /^\s*[*•-]\s+/.test(line);
    const parts: ReactNode[] = line.replace(/^\s*[*•-]\s+/, "").split(/\*\*([^*]+)\*\*/g)
      .map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part));
    return <p key={i} className={`min-h-[0.75rem] ${bullet ? "-indent-3 pl-5 before:content-['•_']" : ""}`}>{parts}</p>;
  });
}

export default function AssistantView({ cw }: { cw: Caseworker }) {
  const bottom = useRef<HTMLDivElement>(null);
  const { messages, isRecording, isProcessing, currentStageIndex, draftStages } = cw;

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, isProcessing, currentStageIndex]);

  return (
    <div className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[1fr_18rem]">
      <section aria-label="Conversation" className="card flex h-[70dvh] min-h-0 flex-col lg:h-auto">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
              <p className="text-lg font-bold">Tell me about yourself</p>
              <p className="max-w-sm text-sm text-muted">For example: “I am a farmer from Telangana, I am 42 and I earn 1.5 lakh a year.”</p>
            </div>
          )}
          {messages.map(msg => (
            <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === "user" ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-canvas"}`}>
                <RichText text={msg.text} />
                {msg.kind === "schemes" && (
                  <ul className="mt-3 space-y-2">
                    {cw.schemes.map(scheme => (
                      <li key={scheme.id} className="card space-y-2 p-3">
                        <p className="font-bold">{scheme.title}</p>
                        <SchemeStatus scheme={scheme} />
                        <p className="text-muted">{scheme.eligibility_reason}</p>
                        <button type="button" disabled={isProcessing} onClick={() => cw.startDraft(scheme.id)} className="btn btn-primary">Start draft</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
          {draftStages.length > 0 && currentStageIndex !== -1 && <DraftPanel cw={cw} />}
          {isProcessing && (
            <p role="status" className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin text-brand" /> Working on it…</p>
          )}
          <div ref={bottom} />
        </div>

        <div className="flex flex-col items-center gap-3 border-t border-line py-4">
          <div className="relative">
            {isRecording && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-accent opacity-40" />}
            <button type="button" data-testid="mic" onClick={isRecording ? cw.stopRecording : cw.startRecording} disabled={isProcessing && !isRecording}
              aria-label={isRecording ? "Stop recording" : "Start speaking"}
              className={`relative flex h-20 w-20 items-center justify-center rounded-full ring-8 transition-colors disabled:opacity-50 ${isRecording ? "bg-red-600 text-white ring-red-100" : "bg-brand text-white ring-accent-soft hover:bg-brand-dark"}`}>
              {isRecording ? <Square className="h-7 w-7 fill-current" /> : <Mic className="h-9 w-9" />}
            </button>
          </div>
          <p className="text-xs text-muted">{isRecording ? "Listening. Tap to stop." : "Tap to speak. Please do not say your Aadhaar number."}</p>
        </div>
      </section>

      <aside className="card min-h-0 space-y-3 overflow-y-auto p-5">
        <h3 className="font-bold">What I know about you</h3>
        <dl className="divide-y divide-line text-sm">
          {[...CORE_FIELDS, ...EXTRA_FIELDS.filter(([key]) => cw.userProfile?.[key])].map(([key, label]) => (
            <div key={key} className="flex justify-between gap-3 py-2">
              <dt className="text-muted">{label}</dt>
              <dd className="break-all text-right font-semibold">{String(cw.userProfile?.[key] ?? "") || <span className="font-normal text-muted">Not yet</span>}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  );
}
