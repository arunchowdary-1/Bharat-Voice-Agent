import { Bell, ExternalLink, Trash2 } from "lucide-react";
import type { Caseworker } from "@/hooks/useCaseworker";
import { daysLeft, downloadReminder } from "@/lib/reminders";

export default function ApplicationsView({ cw, go }: { cw: Caseworker; go: () => void }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-4xl">My <em>list</em></h1>
        <p className="text-sm text-muted">Schemes you saved. Mark one as applied after you have submitted it on the official portal.</p>
      </div>
      <p role="status" className="text-sm text-red-600">{cw.listError}</p>
      {!cw.applications.some(a => a.status === "applied" || cw.catalogue.some(s => s.id === a.scheme_id && !s.closed)) && (
        <div className="card space-y-3 p-6 text-sm text-muted">
          <p>Nothing saved yet. Press “Save” on any scheme.</p>
          <button type="button" className="btn btn-primary" onClick={go}>See schemes</button>
        </div>
      )}
      <ul className="space-y-3">
        {cw.applications.map(a => {
          const scheme = cw.catalogue.find(s => s.id === a.scheme_id);
          // A closed scheme drops off the list, unless the person already applied for it
          if (!scheme || (scheme.closed && a.status !== "applied")) return null;
          const left = scheme.closes && !scheme.closed ? daysLeft(scheme.closes) : null;
          return (
            <li key={a.scheme_id} className="card flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-60 flex-1">
                <h2 className="font-bold leading-snug">{scheme.title}</h2>
                <p className="text-xs text-muted">{scheme.application_deadline}</p>
                {left !== null && a.status === "saved" && <p className={`text-sm font-semibold ${left <= 14 ? "text-red-600" : ""}`}>{left === 0 ? "Last day today" : `${left} days left`}</p>}
                {a.status === "applied" && <p className="text-sm font-semibold text-emerald-700">You marked this as applied</p>}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={a.status === "applied"} onChange={e => cw.saveApplication(a.scheme_id, e.target.checked ? "applied" : "saved")} /> Applied
              </label>
              {left !== null && <button type="button" className="btn btn-secondary" onClick={() => downloadReminder(scheme)}><Bell className="h-4 w-4" /> Add reminder</button>}
              {scheme.source_url && <a href={scheme.source_url} target="_blank" rel="noreferrer" className="btn btn-secondary"><ExternalLink className="h-4 w-4" /> Official portal</a>}
              <button type="button" className="btn btn-secondary" aria-label={`Remove ${scheme.title}`} onClick={() => cw.removeApplication(a.scheme_id)}><Trash2 className="h-4 w-4" /></button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
