"use client";

import Logo from "@/components/Logo";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Mic } from "lucide-react";
import PhoneLogin from "@/components/PhoneLogin";
import Dashboard from "@/components/Dashboard";
import Landing from "@/components/Landing";
import { getSupabase } from "@/lib/api";
import { useChatStore } from "@/store/chatStore";

// Needs an SMS provider set up in Supabase, so it is off until then
const PHONE_LOGIN = process.env.NEXT_PUBLIC_PHONE_LOGIN === "true";

const CARD = "w-full max-w-sm space-y-4";
const BUTTON = "btn btn-primary w-full";

function Screen({ children, onBack }: { children: ReactNode; onBack?: () => void }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between border-r border-line bg-brand-soft p-12 lg:flex">
        <p className="flex items-center gap-3 text-lg font-extrabold"><Logo /> Bharat Voice Agent</p>
        <div className="max-w-md space-y-6">
          <span aria-hidden className="flex h-24 w-24 items-center justify-center rounded-full bg-brand text-white ring-[18px] ring-white"><Mic className="h-11 w-11" /></span>
          <h1 className="text-4xl font-extrabold leading-tight">Speak. Find the schemes meant for you.</h1>
          <p className="text-muted">हिन्दी, తెలుగు, தமிழ், ಕನ್ನಡ, മലയാളം, मराठी, ગુજરાતી, বাংলা and English.</p>
        </div>
        <p className="text-sm text-muted">Not a government website. Apply on the official portals.</p>
      </section>
      <section className="relative flex items-center justify-center bg-white p-6">
        {onBack && <button type="button" onClick={onBack} className="btn btn-secondary absolute left-5 top-5">Back</button>}
        <div className="flex w-full flex-col items-center gap-6">
          <Logo className="h-12 w-auto lg:hidden" />
          {children}
        </div>
      </section>
    </main>
  );
}

export default function AuthGate() {
  // undefined: still checking. null: logged out.
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [email, setEmail] = useState("");

  // True after the user arrives from a password reset email
  const [recovering, setRecovering] = useState(false);

  // Which logged-out page to show. null is the welcome page.
  const [form, setForm] = useState<"login" | "signup" | null>(null);

  useEffect(() => {
    const { data } = getSupabase().auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") {
        setRecovering(false);
        setForm("login");
      }
      const user = session && !session.user.is_anonymous ? session.user : null;
      // The next person to log in must not see this person's chat
      if (!user) useChatStore.getState().clearMessages();
      setUserId(user?.id ?? null);
      setEmail(user?.email || (user?.phone ? `+${user.phone}` : ""));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (userId === undefined) return <p className="p-6 text-muted">Loading…</p>;
  if (userId === null) return form
    ? <Screen onBack={() => setForm(null)}><LoginChoice startWithSignUp={form === "signup"} /></Screen>
    : <Landing onLogin={() => setForm("login")} onSignUp={() => setForm("signup")} />;
  if (recovering) return <Screen><NewPasswordForm onDone={() => setRecovering(false)} /></Screen>;
  return <Dashboard key={userId} email={email} />;
}

function LoginChoice({ startWithSignUp }: { startWithSignUp: boolean }) {
  const [byPhone, setByPhone] = useState(false);
  if (!PHONE_LOGIN) return <LoginForm startWithSignUp={startWithSignUp} />;
  return (
    <>
      {byPhone ? <PhoneLogin /> : <LoginForm startWithSignUp={startWithSignUp} />}
      <button type="button" className="btn btn-secondary w-full max-w-sm" onClick={() => setByPhone(!byPhone)}>
        {byPhone ? "Use email instead" : "Use phone number instead"}
      </button>
    </>
  );
}

function NewPasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { error } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message);
    else onDone();
  };

  return (
    <form onSubmit={submit} className={CARD}>
      <h2 className="text-2xl font-extrabold text-ink">Set a new password</h2>
      <label className="block space-y-1 text-sm text-muted">
        <span>New password</span>
        <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="field" />
        <span className="block text-xs">At least 8 characters.</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy} className={BUTTON}>{busy ? "Please wait…" : "Save password"}</button>
    </form>
  );
}

function LoginForm({ startWithSignUp }: { startWithSignUp: boolean }) {
  const [isSignUp, setIsSignUp] = useState(startWithSignUp);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const sendResetLink = async () => {
    setError("");
    setNotice("");
    if (!email) return setError("Type your email address first.");
    setBusy(true);
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setBusy(false);
    if (error) setError(error.message);
    // Same message either way, so nobody can find out which emails have accounts
    else setNotice("If that email has an account, a password reset link is on its way.");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const auth = getSupabase().auth;
      if (isSignUp) {
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        // No session means Supabase wants the email address confirmed first
        if (!data.session) {
          setNotice("Check your email and click the confirmation link, then log in.");
          setIsSignUp(false);
        }
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={CARD}>
      <h2 className="text-2xl font-extrabold text-ink">{isSignUp ? "Create your account" : "Log in"}</h2>
      <label className="block space-y-1 text-sm text-muted">
        <span>Email</span>
        <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="field" />
      </label>
      <label className="block space-y-1 text-sm text-muted">
        <span>Password</span>
        <input type="password" required minLength={isSignUp ? 8 : undefined} autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} className="field" />
        {isSignUp && <span className="block text-xs">At least 8 characters.</span>}
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-brand">{notice}</p>}
      <button type="submit" disabled={busy} className={BUTTON}>
        {busy ? "Please wait…" : isSignUp ? "Sign up" : "Log in"}
      </button>
      {!isSignUp && (
        <button type="button" onClick={sendResetLink} disabled={busy} className="w-full text-sm text-brand hover:underline disabled:opacity-50">
          Forgot password?
        </button>
      )}
      <button type="button" onClick={() => { setIsSignUp(!isSignUp); setError(""); setNotice(""); }} className="w-full text-sm text-brand hover:underline">
        {isSignUp ? "Already have an account? Log in" : "New here? Create an account"}
      </button>
    </form>
  );
}
