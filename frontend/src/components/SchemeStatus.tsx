import type { Scheme } from "@/lib/types";

const LABELS = {
  eligible: ["You appear to qualify", "bg-emerald-100 text-emerald-800"],
  check: ["Please check one condition", "bg-amber-100 text-amber-900"],
  need_info: ["More details needed", "bg-brand-soft text-brand"],
} as const;

export default function SchemeStatus({ scheme }: { scheme: Scheme }) {
  const [label, tint] = scheme.closed ? ["Applications closed", "bg-red-100 text-red-800"] : scheme.status ? LABELS[scheme.status] : ["", ""];
  return label ? <span className={`inline-block self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${tint}`}>{label}</span> : null;
}
