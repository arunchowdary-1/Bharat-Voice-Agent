"use client";

import Logo from "@/components/Logo";
import { useState } from "react";
import { ArrowRight, Check, Mic } from "lucide-react";

// The same sentence in several languages, so visitors can see their own
const EXAMPLES = [
  { id: "hi", name: "हिन्दी", text: "मैं तेलंगाना का किसान हूँ। मेरी उम्र 42 साल है और सालाना आमदनी 1.5 लाख रुपये है।" },
  { id: "te", name: "తెలుగు", text: "నేను తెలంగాణకు చెందిన రైతును. నా వయసు 42, ఏడాదికి 1.5 లక్షలు సంపాదిస్తాను." },
  { id: "ta", name: "தமிழ்", text: "நான் தெலங்கானாவைச் சேர்ந்த விவசாயி. எனக்கு 42 வயது, ஆண்டு வருமானம் 1.5 லட்சம் ரூபாய்." },
  { id: "kn", name: "ಕನ್ನಡ", text: "ನಾನು ತೆಲಂಗಾಣದ ರೈತ. ನನಗೆ 42 ವರ್ಷ, ವರ್ಷಕ್ಕೆ 1.5 ಲಕ್ಷ ಸಂಪಾದಿಸುತ್ತೇನೆ." },
  { id: "en", name: "English", text: "I am a farmer from Telangana. I am 42 and I earn 1.5 lakh a year." },
];

const WAVE = [10, 18, 30, 22, 40, 26, 48, 32, 20, 36, 52, 34, 24, 44, 28, 16, 32, 22, 12, 8];

const STEPS = [
  ["Speak", "Say who you are and what you do, the way you would tell a neighbour. No forms to begin."],
  ["See your schemes", "Get the schemes you may qualify for, with the reason, the benefit and the documents needed."],
  ["Prepare your application", "Check your details, download the draft and apply on the official portal."],
];

export default function Landing({ onLogin, onSignUp }: { onLogin: () => void; onSignUp: () => void }) {
  const [example, setExample] = useState(EXAMPLES[0]);

  return (
    <main className="min-h-dvh bg-white">
      <div className="border-b border-line bg-canvas">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <span className="flex items-center gap-3 font-extrabold">
            <Logo className="h-9 w-auto" /> Bharat Voice
          </span>
          <button type="button" onClick={onLogin} className="btn btn-secondary">Log in</button>
        </header>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div>
            <h1 className="font-display text-5xl leading-[1.05] sm:text-7xl">Government schemes, <em>found by simply speaking.</em></h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">Tell us about yourself in your own language. We show the schemes you may qualify for and help you prepare the application.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={onSignUp} className="btn btn-primary px-6 py-3.5 text-base">Get started <ArrowRight className="h-5 w-5" /></button>
              <button type="button" onClick={onLogin} className="btn btn-secondary px-6 py-3.5 text-base">I have an account</button>
            </div>
          </div>

          <div className="card p-5 sm:p-7">
            <div role="group" aria-label="Show the example in" className="flex flex-wrap gap-1.5">
              {EXAMPLES.map(e => (
                <button key={e.id} type="button" lang={e.id} aria-pressed={e.id === example.id} onClick={() => setExample(e)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm transition-colors ${e.id === example.id ? "bg-brand font-semibold text-white" : "text-muted hover:bg-canvas"}`}>
                  {e.name}
                </button>
              ))}
            </div>
            <p lang={example.id} className="mt-6 min-h-28 text-xl font-semibold leading-relaxed sm:text-2xl">“{example.text}”</p>
            <div aria-hidden className="mt-4 flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand text-white ring-8 ring-accent-soft"><Mic className="h-7 w-7" /></span>
              <span className="flex h-14 flex-1 items-center gap-1 overflow-hidden">
                {WAVE.map((h, i) => <span key={i} className="w-1.5 shrink-0 rounded-full bg-accent/70" style={{ height: h }} />)}
              </span>
            </div>
            <div className="mt-6 rounded-2xl border border-line bg-canvas p-4">
              <p className="text-xs text-muted">Example of what you could see</p>
              <ul className="mt-2 divide-y divide-line text-sm">
                {[["PM-KISAN", "Income support for farmer families"], ["Telangana Rythu Bharosa", "Investment support for farmers"]].map(([name, about]) => (
                  <li key={name} className="flex items-center gap-3 py-2.5">
                    <Check aria-hidden className="h-5 w-5 shrink-0 text-brand" />
                    <span><span className="block font-bold">{name}</span><span className="text-muted">{about}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-3xl font-extrabold tracking-tight">Three steps, in your language</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t-2 border-ink pt-5">
              <span className="text-4xl font-extrabold text-accent">{i + 1}</span>
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-brand-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
          <div className="max-w-xl">
            <h2 className="text-2xl font-extrabold tracking-tight">You stay in control</h2>
            <p className="mt-2 leading-relaxed text-muted">We never submit anything for you. We store only the last 4 digits of an Aadhaar number. Please confirm eligibility on the official portal.</p>
          </div>
          <button type="button" onClick={onSignUp} className="btn btn-primary px-6 py-3.5 text-base">Create your account</button>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 py-8 text-sm text-muted">Bharat Voice Agent is not a government website.</footer>
    </main>
  );
}
