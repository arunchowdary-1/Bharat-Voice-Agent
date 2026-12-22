import { ExternalLink } from "lucide-react";
import SchemeStatus from "@/components/SchemeStatus";
import { daysLeft } from "@/lib/reminders";
import type { Caseworker } from "@/hooks/useCaseworker";
import type { Scheme } from "@/lib/types";

function SchemeCard({ scheme, onDraft, busy, saved, onSave }: { scheme: Scheme; onDraft?: () => void; busy: boolean; saved: boolean; onSave: () => void }) {
  return (
    <li className="card flex flex-col gap-3 p-5">
      <h3 className="font-bold leading-snug">{scheme.title}</h3>
      <SchemeStatus scheme={scheme} />
      {scheme.eligibility_reason && <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm">{scheme.eligibility_reason}</p>}
      <p className="text-sm">{scheme.benefits || scheme.description}</p>
      <dl className="space-y-1 text-xs text-muted">
        {!!scheme.required_documents?.length && <div><dt className="inline font-semibold">Documents: </dt><dd className="inline">{scheme.required_documents.join(", ")}</dd></div>}
      </dl>
      {!!scheme.also_needed?.length && (
        <details className="text-xs text-muted">
          <summary className="cursor-pointer font-semibold">Also check before applying</summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">{scheme.also_needed.map(c => <li key={c}>{c}</li>)}</ul>
        </details>
      )}
      {scheme.last_checked && (
        <p className="text-xs text-muted">
          Eligibility rules checked on {new Date(scheme.last_checked).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
          {scheme.source_type === "official" ? " against a government source. Confirm the last date on the portal." : " using news and guide sites. Confirm on the portal."}
        </p>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {onDraft && <button type="button" disabled={busy} onClick={onDraft} className="btn btn-primary">Start draft</button>}
        <button type="button" disabled={saved} onClick={onSave} className="btn btn-secondary">{saved ? "Saved" : "Save"}</button>
        {scheme.source_url && <a href={scheme.source_url} target="_blank" rel="noreferrer" className="btn btn-secondary"><ExternalLink className="h-4 w-4" /> Official portal</a>}
      </div>
      <p className="border-t border-black/10 pt-3 text-sm">
        <strong>Deadline: </strong>{scheme.application_deadline || "No last date recorded. Check the portal."}
        {scheme.closes && !scheme.closed && <strong className={daysLeft(scheme.closes) <= 14 ? "text-red-600" : ""}> {daysLeft(scheme.closes) === 0 ? "Last day today." : `${daysLeft(scheme.closes)} days left.`}</strong>}
      </p>
    </li>
  );
}

export default function SchemesView({ cw, query, onDraft }: { cw: Caseworker; query: string; onDraft: (id: string) => void }) {
  const words = query.trim().toLowerCase();
  const listProps = (id: string) => ({ saved: cw.applications.some(a => a.scheme_id === id), onSave: () => cw.saveApplication(id, "saved") });
  const all = cw.catalogue.filter(s => !s.closed && `${s.title} ${s.description ?? ""} ${s.benefits ?? ""}`.toLowerCase().includes(words));

  return (
    <div className="space-y-8">
      <section className={words ? "hidden" : ""}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-4xl">Schemes <em>for you</em></h1>
            <p className="text-sm text-muted">Matched by fixed rules from your details. The government office makes the final decision.</p>
          </div>
          <button type="button" className="btn btn-primary" disabled={cw.isProcessing || !cw.userProfile} onClick={cw.checkSchemes}>
            {cw.isProcessing ? "Checking…" : "Check my schemes"}
          </button>
        </div>
        <p role="status" className="mt-2 text-sm text-red-600">{cw.status !== "Saved" && cw.status}</p>
        {cw.schemes.length > 0 ? (
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {cw.schemes.map(s => <SchemeCard key={s.id} scheme={s} busy={cw.isProcessing} onDraft={() => onDraft(s.id)} {...listProps(s.id)} />)}
          </ul>
        ) : (
          <p className="card mt-3 p-6 text-sm text-muted">
            {cw.checkedSchemes ? "No matches yet. Add more details to your profile and check again."
              : cw.userProfile ? "Press “Check my schemes” to match your saved details."
              : "Speak to the assistant or fill in your profile first."}
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold">{words ? `Results for “${query.trim()}”` : "All schemes"}</h2>
        {all.length === 0 && <p className="mt-2 text-sm text-muted">No schemes match. Try another word.</p>}
        <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {all.map(s => <SchemeCard key={s.id} scheme={s} busy={cw.isProcessing} {...listProps(s.id)} />)}
        </ul>
      </section>
    </div>
  );
}
