import type { Event } from "../../types";

/** "Pfarreiblatt Zug, Seite 12" or "Website Pfarrei Bülach". */
export function sourceLine(e: Event): string {
  return e.source_kind === "pdf" ? `${e.source_name}, Seite ${e.page + 1}` : `Website ${e.source_name}`;
}

export function checkedLine(e: Event): string {
  const d = new Date(e.checked);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
}

const LANGUAGE: Record<string, string> = {
  it: "Italienisch", es: "Spanisch", pt: "Portugiesisch", hr: "Kroatisch", pl: "Polnisch", en: "Englisch", fr: "Französisch", al: "Albanisch", sq: "Albanisch",
  ta: "Tamilisch", vi: "Vietnamesisch", la: "Lateinisch", uk: "Ukrainisch", hu: "Ungarisch", sl: "Slowenisch", ml: "Indisch", ti: "Eritreisch", tl: "Philippinisch",
};

/** Facts that are kept apart from the category. */
export function labels(e: Event): string[] {
  const out: string[] = [];
  if (e.language && e.language !== "de") out.push(LANGUAGE[e.language] ?? e.language);
  if (e.confession && e.confession !== "katholisch") out.push(e.confession);
  return out;
}

export function timeRange(e: Event): string {
  const t = (s: string) => `${Number(s.slice(0, 2))}.${s.slice(3)}`;
  if (!e.raw_time) return "";
  return e.end_time ? `${t(e.raw_time)}–${t(e.end_time)} Uhr` : `${e.from_only ? "ab " : ""}${t(e.raw_time)} Uhr`;
}
