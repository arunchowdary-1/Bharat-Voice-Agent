"use client";

import { useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/api";

export default function PhoneLogin() {
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const phone = `+91${number}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const auth = getSupabase().auth;
    const { error } = sent ? await auth.verifyOtp({ phone, token: code, type: "sms" }) : await auth.signInWithOtp({ phone });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm space-y-4">
      <h2 className="text-2xl font-extrabold text-ink">Log in with your phone</h2>
      <label className="block space-y-1 text-sm text-muted">
        <span>Mobile number (10 digits)</span>
        <span className="flex items-center gap-2">
          <span>+91</span>
          <input type="tel" inputMode="numeric" required pattern="[6-9][0-9]{9}" autoComplete="tel-national" disabled={sent} value={number} onChange={e => setNumber(e.target.value.replace(/\D/g, "").slice(0, 10))} className="field" />
        </span>
      </label>
      {sent && (
        <label className="block space-y-1 text-sm text-muted">
          <span>Code from the SMS</span>
          <input inputMode="numeric" required autoComplete="one-time-code" maxLength={8} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} className="field" />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? "Please wait…" : sent ? "Log in" : "Send code"}</button>
      {sent && <button type="button" className="w-full text-sm text-brand hover:underline" onClick={() => { setSent(false); setCode(""); setError(""); }}>Change number or send again</button>}
    </form>
  );
}
