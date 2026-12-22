import type { Caseworker } from "@/hooks/useCaseworker";
import { PROFILE_FIELDS } from "@/lib/types";

export default function ProfileForm({ cw }: { cw: Caseworker }) {
  return (
    <form onSubmit={e => { e.preventDefault(); cw.saveProfile(); }} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {PROFILE_FIELDS.map(([key, label]) => (
          <label key={key} className="space-y-1 text-xs font-medium text-muted">
            <span>{label}</span>
            <input name={key} className="field" value={String(cw.userProfile?.[key] ?? "")} onChange={e => cw.editProfile(key, e.target.value)} />
          </label>
        ))}
        <label className="space-y-1 text-xs font-medium text-muted">
          <span>Aadhaar (last 4 digits only)</span>
          <input name="aadhaar_last4" className="field" inputMode="numeric" maxLength={4} value={String(cw.userProfile?.aadhaar_last4 ?? "")} onChange={e => cw.editProfile("aadhaar_last4", e.target.value.replace(/\D/g, ""))} />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={cw.isProcessing} className="btn btn-primary">Save changes</button>
        <span role="status" className="text-sm text-muted">{cw.status}</span>
      </div>
    </form>
  );
}
