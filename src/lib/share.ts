import type { Event } from "../types";
import { sourceLine, timeRange } from "../public/lib/source";

/** Text for sharing one event. */
export function formatEvent(e: Event): string {
  return [
    e.cancelled ? "FÄLLT AUS" : "",
    e.raw_event_type ?? "",
    `${e.raw_date_text}, ${timeRange(e)}`,
    [e.place, e.parish].filter(Boolean).join(", "),
    `Quelle: ${sourceLine(e)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** FR-6.2: native Web Share API when available, falling back to copy. */
export async function shareOrCopy(text: string, title = "Kirchenblatt Agenda"): Promise<"shared" | "copied" | "failed"> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      // user cancelled or share failed — fall through to copy
    }
  }
  const ok = await copyToClipboard(text);
  return ok ? "copied" : "failed";
}
