"use client";

import Logo from "@/components/Logo";
import { Fragment, useState } from "react";
import { Bookmark, Globe, House, LogOut, Mic, ScrollText, Search, UserRound } from "lucide-react";
import DocumentReader from "@/components/DocumentReader";
import ApplicationsView from "@/components/views/ApplicationsView";
import ProfileForm from "@/components/ProfileForm";
import AssistantView from "@/components/views/AssistantView";
import HomeView from "@/components/views/HomeView";
import SchemesView from "@/components/views/SchemesView";
import { useCaseworker } from "@/hooks/useCaseworker";
import { signOut } from "@/lib/api";
import { LANGUAGES } from "@/lib/types";

const NAV = [
  { id: "home", label: "Home", icon: House },
  { id: "assistant", label: "Assistant", icon: Mic },
  { id: "schemes", label: "Schemes", icon: ScrollText },
  { id: "saved", label: "My list", icon: Bookmark },
  { id: "profile", label: "Profile", icon: UserRound },
] as const;

export type View = (typeof NAV)[number]["id"];

const ITEM = "flex cursor-pointer flex-col items-center gap-1 rounded-lg px-1.5 py-2 text-xs font-medium disabled:opacity-50 md:flex-row md:gap-3 md:px-3 md:text-sm";

export default function Dashboard({ email }: { email: string }) {
  const cw = useCaseworker();
  const [view, setView] = useState<View>("home");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const busy = cw.isRecording || cw.isProcessing;
  const name = String(cw.userProfile?.name ?? "") || email;

  const go = (next: View) => { setQuery(""); setView(next); };
  const search = (text: string) => { setQuery(text); setView("schemes"); };

  return (
    <div className="flex h-dvh flex-col bg-white md:flex-row">
      <nav aria-label="Main" className="order-last flex shrink-0 justify-around border-t border-line bg-canvas p-2 md:order-first md:w-56 md:flex-col md:justify-start md:gap-0.5 md:overflow-y-auto md:border-r md:border-t-0 md:p-3">
        <p className="mb-2 hidden items-center gap-2 whitespace-nowrap px-2 py-2 text-base font-bold md:flex"><Logo className="h-7 w-auto" /> Bharat Voice</p>
        <div className="mb-3 hidden items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium md:flex">
          <span aria-hidden className="h-5 w-5 shrink-0 rounded-full bg-gradient-to-br from-orange-300 to-rose-500" />
          <span className="truncate">{name}</span>
        </div>

        {NAV.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => go(id)} aria-current={view === id ? "page" : undefined}
            className={`${ITEM} ${view === id ? "bg-brand-soft text-ink" : "text-muted hover:bg-brand-soft"}`}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}

        <div className="hidden md:block">
          <p className="mb-1 mt-5 px-3 text-xs text-muted">Pinned languages</p>
          {LANGUAGES.filter(l => ["hi-IN", "te-IN", "ta-IN", "en-IN"].includes(l.code)).map(l => (
            <Fragment key={l.code}>
              <button type="button" disabled={busy} aria-pressed={cw.selectedLanguage === l.code} onClick={() => cw.setSelectedLanguage(l.code)}
                className={`${ITEM} w-full ${cw.selectedLanguage === l.code ? "font-semibold text-ink" : "text-muted hover:bg-brand-soft"}`}>
                <Globe aria-hidden className={`h-4 w-4 ${cw.selectedLanguage === l.code ? "text-accent" : ""}`} /> {l.name.split(" ")[0]}
              </button>
            </Fragment>
          ))}
        </div>

        <div className="mt-auto hidden rounded-xl border border-line bg-white p-3 md:block">
          <p className="text-sm font-semibold">Tell your family</p>
          <p className="mb-2 text-xs text-muted">They may qualify too.</p>
          <button type="button" className="btn btn-secondary w-full" onClick={() => navigator.clipboard.writeText(window.location.origin).then(() => setCopied(true))}>
            {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
        <button type="button" onClick={signOut} disabled={busy} className={`${ITEM} text-muted hover:bg-brand-soft`}>
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-line px-4 py-3 md:px-8">
          <Logo className="h-6 w-auto shrink-0 md:hidden" />
          <p className="hidden w-32 shrink-0 text-sm font-semibold lg:block">{view === "home" ? "My workspace" : NAV.find(n => n.id === view)?.label}</p>
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm lg:max-w-sm">
            <Search aria-hidden className="h-4 w-4 shrink-0 text-muted" />
            <span className="sr-only">Search schemes</span>
            <input type="search" value={query} onChange={e => search(e.target.value)} placeholder="Search schemes" className="w-full min-w-0 bg-transparent outline-none" />
          </label>
          <div className="ml-auto flex items-center gap-3">
            {view === "assistant" && cw.messages.length > 0 && (
              <button type="button" onClick={cw.clearChat} disabled={busy} className="btn btn-secondary">Clear chat</button>
            )}
            <label className="rounded-lg border border-line px-2 py-2 text-sm">
              <span className="sr-only">Language</span>
              <select value={cw.selectedLanguage} onChange={e => cw.setSelectedLanguage(e.target.value)} disabled={busy} className="max-w-24 cursor-pointer bg-transparent sm:max-w-36">
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </label>
            <span title={name} aria-hidden className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold uppercase text-white sm:flex">{name.slice(0, 2)}</span>
          </div>
        </header>

        <main className={`min-h-0 flex-1 overflow-y-auto p-4 md:p-8 ${view === "assistant" ? "lg:overflow-hidden" : ""}`}>
          {cw.loadError && <p role="alert" className="mb-4 rounded-lg bg-accent-soft px-4 py-3 text-sm">{cw.loadError}</p>}
          <div className="mx-auto h-full max-w-6xl">
            {view === "home" && <HomeView cw={cw} go={go} search={search} />}
            {view === "assistant" && <AssistantView cw={cw} />}
            {view === "schemes" && <SchemesView cw={cw} query={query} onDraft={id => { go("assistant"); cw.startDraft(id); }} />}
            {view === "saved" && <ApplicationsView cw={cw} go={() => go("schemes")} />}
            {view === "profile" && (
              <div className="card max-w-2xl space-y-4 p-6">
                <div>
                  <h1 className="font-display text-4xl">Your <em>profile</em></h1>
                  <p className="text-sm text-muted">Used to match schemes and fill your drafts. Check that it is correct.</p>
                </div>
                <DocumentReader cw={cw} />
                <ProfileForm cw={cw} />
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
