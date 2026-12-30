import type { Event } from "../../types";
import { sourceLine } from "./source";

const esc = (t: string) => t.replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");

function event_end(e: Event, stamp: string): string | null {
  return e.end_time ? `DTEND;TZID=Europe/Zurich:${stamp}T${e.end_time.replace(":", "")}00` : null;
}

/** Downloads a single-event .ics file — new for the public site (the
 * mockup's "Kalender" button); nothing equivalent exists in the admin app. */
export function downloadIcs(e: Event): void {
  if (!e.iso_date) return;
  const stamp = e.iso_date.replace(/-/g, "");
  const timeMatch = (e.raw_time ?? "").match(/(\d{1,2})[.:](\d{2})/);
  const hhmm = timeMatch ? `${timeMatch[1].padStart(2, "0")}${timeMatch[2]}` : "0000";
  const location = [e.place, e.parish].filter(Boolean).join(", ");
  const description = esc(`${e.details} Quelle: ${sourceLine(e)}`.trim());
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Brot des Lebens//Kirchenblatt Agenda//DE",
    "BEGIN:VEVENT",
    `UID:event-${e.id}@brotdeslebens.ch`,
    `DTSTAMP:${stamp}T${hhmm}00`,
    `DTSTART;TZID=Europe/Zurich:${stamp}T${hhmm}00`,
    `SUMMARY:${e.cancelled ? "ABGESAGT: " : ""}${esc(e.raw_event_type ?? "Gottesdienst")}`,
    event_end(e, stamp),
    e.cancelled ? "STATUS:CANCELLED" : null,
    location ? `LOCATION:${esc(location)}` : null,
    description ? `DESCRIPTION:${description}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter((line): line is string => line != null)
    .join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `event-${e.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}
