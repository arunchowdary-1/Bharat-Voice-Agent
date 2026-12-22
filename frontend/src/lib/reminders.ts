import type { Scheme } from "@/lib/types";

export function daysLeft(closes: string): number {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return Math.round((Date.parse(closes) - Date.parse(today)) / 86400000);
}

// A calendar file with a reminder 3 days before the last date. The phone's own calendar does the reminding.
export function downloadReminder(scheme: Scheme) {
  if (!scheme.closes) return;
  const day = scheme.closes.replace(/-/g, "");
  const esc = (s: string) => s.replace(/([\\;,])/g, "\\$1");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bharat Voice Agent//EN", "BEGIN:VEVENT",
    `UID:${scheme.id}-${day}@bharat-voice`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${day}`, `SUMMARY:${esc(`Last date: ${scheme.title}`)}`,
    `DESCRIPTION:${esc(`Confirm the date and apply at ${scheme.source_url ?? "the official portal"}`)}`,
    "BEGIN:VALARM", "TRIGGER:-P3D", "ACTION:DISPLAY", "DESCRIPTION:Scheme last date in 3 days", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `reminder_${scheme.id}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
