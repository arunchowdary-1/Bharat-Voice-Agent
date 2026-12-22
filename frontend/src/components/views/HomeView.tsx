import { ArrowRight, GraduationCap, HardHat, ListChecks, Mic, Sprout, UserRound, type LucideIcon } from "lucide-react";
import { daysLeft } from "@/lib/reminders";
import type { Caseworker } from "@/hooks/useCaseworker";
import { filledCount, CORE_FIELDS } from "@/lib/types";
import type { View } from "@/components/Dashboard";

const ORBS = [
  "from-orange-300 to-rose-500", "from-sky-300 to-indigo-500", "from-emerald-300 to-teal-600",
  "from-fuchsia-300 to-violet-600", "from-amber-200 to-orange-500", "from-cyan-300 to-blue-600",
];

const GROUPS: { title: string; search: string; art: string; icon: LucideIcon }[] = [
  { title: "Support for farmers", search: "farmer", art: "from-emerald-900 via-emerald-700 to-lime-500", icon: Sprout },
  { title: "Scholarships for students", search: "scholarship", art: "from-indigo-950 via-violet-800 to-fuchsia-500", icon: GraduationCap },
  { title: "Pension for workers", search: "pension", art: "from-stone-900 via-rose-900 to-orange-500", icon: HardHat },
];

interface Props {
  cw: Caseworker;
  go: (view: View) => void;
  search: (query: string) => void;
}

export default function HomeView({ cw, go, search }: Props) {
  const filled = filledCount(cw.userProfile);
  const total = CORE_FIELDS.length;
  const name = String(cw.userProfile?.name ?? "").split(" ")[0];
  const matched = cw.schemes.length > 0;
  const list = (matched ? cw.schemes : cw.catalogue.filter(s => !s.closed)).slice(0, 6);

  // Saved, not yet applied, and closing within 30 days
  const due = cw.applications.filter(a => a.status === "saved")
    .flatMap(a => cw.catalogue.filter(s => s.id === a.scheme_id && s.closes && !s.closed))
    .map(s => ({ title: s.title, left: daysLeft(s.closes!) }))
    .filter(s => s.left <= 30)
    .sort((a, b) => a.left - b.left);

  const services = [
    { title: "Speak", icon: Mic, tint: "bg-orange-500", run: () => go("assistant") },
    { title: "Check my schemes", icon: ListChecks, tint: "bg-indigo-500", run: () => { go("schemes"); if (cw.userProfile) cw.checkSchemes(); } },
    { title: "My details", icon: UserRound, tint: "bg-teal-500", run: () => go("profile") },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">Welcome{name && ", "}<em>{name}</em> <span aria-hidden>👋</span></h1>
          <p className="mt-1 text-sm text-muted">Find government schemes and prepare applications by speaking.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => go("assistant")}><Mic className="h-4 w-4" /> Start speaking</button>
      </div>

      {due.length > 0 && (
        <section aria-label="Reminders" className="flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft p-4">
          <ul className="min-w-52 flex-1 space-y-1 text-sm">
            {due.map(d => <li key={d.title}><strong>{d.left === 0 ? "Last day today" : `${d.left} days left`}</strong> to apply for {d.title}</li>)}
          </ul>
          <button type="button" className="btn btn-secondary" onClick={() => go("saved")}>Open my list</button>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <section className="flex min-h-60 flex-col justify-end rounded-2xl bg-gradient-to-br from-[#3f5b85] via-[#6f8db5] to-[#d8c3c9] p-6 text-white sm:p-8">
          <h2 className="text-3xl leading-tight [text-shadow:0_1px_12px_rgb(0_0_0/0.25)]">Turn your own words into<br /><em className="font-display text-4xl sm:text-5xl">the right schemes</em></h2>
          <p className="mt-2 text-sm">Speak in 9 languages and listen to the answer.</p>
          <button type="button" onClick={() => go("assistant")} className="btn mt-5 self-start bg-ink text-white">Try it now <ArrowRight className="h-4 w-4" /></button>
        </section>

        <section>
          <h2 className="mb-3 font-semibold">Quick actions</h2>
          <div className="grid grid-cols-3 gap-3">
            {services.map(({ title, icon: Icon, tint, run }) => (
              <button key={title} type="button" onClick={run} className="group cursor-pointer text-center">
                <span className="relative flex h-36 items-center justify-center rounded-2xl bg-gradient-to-b from-canvas to-[#eef0fb] xl:h-48">
                  <span aria-hidden className="absolute h-14 w-14 -rotate-12 rounded-2xl bg-white shadow-sm transition-transform group-hover:-rotate-[20deg]" />
                  <span className={`relative flex h-12 w-12 translate-x-2 translate-y-2 items-center justify-center rounded-xl text-white shadow-lg ${tint}`}><Icon className="h-6 w-6" /></span>
                </span>
                <span className="mt-2 block text-sm font-medium">{title}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {filled < total && (
        <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-line p-4">
          <div className="min-w-52 flex-1">
            <h2 className="text-sm font-semibold">Complete your profile</h2>
            <div role="progressbar" aria-label="Profile details filled" aria-valuenow={filled} aria-valuemin={0} aria-valuemax={total} className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-soft">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(filled / total) * 100}%` }} />
            </div>
          </div>
          <p className="text-sm text-muted">{filled} of {total} details</p>
          <button type="button" className="btn btn-secondary" onClick={() => go("profile")}>Continue</button>
        </section>
      )}

      {list.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{matched ? "Schemes that may fit you" : "Explore schemes"}</h2>
          <div className="grid gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
            {list.map((s, i) => (
              <button key={s.id} type="button" onClick={() => search(s.title)} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line p-3 text-left transition-colors hover:bg-canvas">
                <span aria-hidden className={`h-11 w-11 shrink-0 rounded-full bg-gradient-to-br ${ORBS[i % ORBS.length]}`} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{s.title}</span>
                  <span className="block truncate text-xs text-muted">{s.eligibility_reason || s.benefits}</span>
                  <span className="block truncate text-xs text-muted">{s.closed ? "Applications closed" : s.application_deadline || "Open"}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 font-semibold">Picked for different needs</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {GROUPS.map(({ title, search: query, art, icon: Icon }) => (
            <button key={title} type="button" onClick={() => search(query)} className={`group relative flex h-36 cursor-pointer items-end overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-left text-white ${art}`}>
              <Icon aria-hidden className="absolute -right-3 -top-3 h-28 w-28 opacity-30 transition-transform group-hover:scale-110" />
              <span className="relative max-w-[10rem] font-semibold leading-snug">{title}</span>
              <ArrowRight aria-hidden className="relative ml-auto h-5 w-5" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
