import type { Event } from "../../types";

/** What a visitor can pick in the search box. */
export type Kind = "canton" | "municipality" | "village" | "church" | "category";
export interface Target {
  kind: Kind;
  /** Identifies the target together with the kind. */
  value: string;
  label: string;
  /** Tells targets with similar names apart, for example "Gemeinde · SO". */
  sub: string;
}

const CANTONS: Record<string, string> = {
  AG: "Aargau", AI: "Appenzell Innerrhoden", AR: "Appenzell Ausserrhoden", BE: "Bern", BL: "Basel-Landschaft", BS: "Basel-Stadt",
  FR: "Freiburg", GE: "Genf", GL: "Glarus", GR: "Graubünden", JU: "Jura", LU: "Luzern", NE: "Neuenburg", NW: "Nidwalden", OW: "Obwalden",
  SG: "St. Gallen", SH: "Schaffhausen", SO: "Solothurn", SZ: "Schwyz", TG: "Thurgau", TI: "Tessin", UR: "Uri", VD: "Waadt", VS: "Wallis",
  ZG: "Zug", ZH: "Zürich",
};
export const cantonName = (code: string) => CANTONS[code] ?? code;

/** "Oberdorf (SO)" -> "Oberdorf" */
const plain = (name: string) => name.replace(/ \([A-Z]{2}\)$/, "");
const villageKey = (e: Event) => `${e.parish}, ${e.region}`;

/** Every target an event belongs to. A village with the name of its municipality is not listed twice. */
export function targetsOf(e: Event): Target[] {
  const out: Target[] = [{ kind: "canton", value: e.document_region, label: cantonName(e.document_region), sub: `Kanton · ${e.document_region}` }];
  const town = e.region ? plain(e.region) : null;
  if (e.region && town) out.push({ kind: "municipality", value: e.region, label: town, sub: `Gemeinde · ${e.document_region}` });
  if (e.parish && e.parish !== town) out.push({ kind: "village", value: villageKey(e), label: e.parish, sub: `Ort in der Gemeinde ${town} · ${e.document_region}` });
  if (e.place) out.push({ kind: "church", value: e.map_location, label: e.place, sub: `${e.parish} · ${e.document_region}` });
  if (e.category) out.push({ kind: "category", value: e.category, label: e.category, sub: "Art der Feier" });
  return out;
}

export function isAt(e: Event, t: Target): boolean {
  switch (t.kind) {
    case "canton": return e.document_region === t.value;
    case "municipality": return e.region === t.value;
    case "village": return villageKey(e) === t.value;
    case "church": return e.map_location === t.value;
    case "category": return e.category === t.value;
  }
}

/** The target for "all events in this village". */
export function villageTarget(e: Event): Target | undefined {
  const t = targetsOf(e);
  return t.find((x) => x.kind === "village") ?? t.find((x) => x.kind === "municipality");
}

/** The text in the search box after a choice. */
export const placeLabel = (t: Target) => (t.kind === "canton" ? `Kanton ${t.label}` : t.kind === "church" ? `${t.label}, ${t.sub.split(" · ")[0]}` : t.label);

export const keyOf = (t: Target) => `${t.kind}:${t.value}`;

export function buildIndex(events: Event[]): Target[] {
  const all = new Map<string, Target>();
  for (const e of events) for (const t of targetsOf(e)) if (!all.has(keyOf(t))) all.set(keyOf(t), t);
  return [...all.values()];
}

export function countTargets(events: Event[]): Map<string, number> {
  const n = new Map<string, number>();
  for (const e of events) for (const t of targetsOf(e)) n.set(keyOf(t), (n.get(keyOf(t)) ?? 0) + 1);
  return n;
}

/** Same form for the usual ways to write a name: Hägendorf = Haegendorf = hagendorf, Sankt = St., Kappel = Kapel. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(sankt|saint|sant|skt)\b/g, "st")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([aou])e/g, "$1")
    .replace(/th/g, "t")
    .replace(/ph/g, "f")
    .replace(/([a-z])\1+/g, "$1")
    .trim();
}

/** Typing mistakes between the word and the beginning of the name (a swap of two letters is one mistake). */
function mistakes(word: string, name: string, limit: number): number {
  let before: number[] = [];
  let last = Array.from({ length: name.length + 1 }, (_, j) => j);
  for (let i = 1; i <= word.length; i++) {
    const row = [i];
    for (let j = 1; j <= name.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (word[i - 1] === name[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && word[i - 1] === name[j - 2] && word[i - 2] === name[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last;
    last = row;
  }
  // The word may be unfinished, so the rest of the name costs nothing; a complete match still wins a tie.
  const best = Math.min(...last.slice(Math.max(1, word.length - limit)));
  return best > limit ? Infinity : best + (last[name.length] === best ? 0 : 0.5);
}

/** 0 = the same word; higher = less alike; Infinity = no match. */
function cost(word: string, name: string): number {
  if (word === name) return 0;
  if (name.startsWith(word)) return 1;
  if (word.length >= 3 && name.includes(word)) return 2;
  const limit = word.length < 4 ? 0 : word.length < 6 ? 1 : 2;
  // "zuk" for Zug: three letters only against a name of three letters.
  if (word.length === 3 && name.length === 3 && word[0] === name[0]) return 2 + mistakes(word, name, 1);
  // Four letters look like the beginning of many long names.
  if (word.length === 4 && name.length > 6) return Infinity;
  return limit ? 2 + mistakes(word, name, limit) : Infinity;
}
const best = (word: string, names: string[]) => Math.min(Infinity, ...names.map((n) => cost(word, n)));

const FILLER = new Set(["in", "im", "bei", "der", "die", "das", "gemeinde", "pfarrei", "ort"]);
const ORDER: Kind[] = ["municipality", "village", "canton", "church", "category"];

const folded = new WeakMap<Target, { name: string[]; around: string[] }>();
function wordsOf(t: Target) {
  let w = folded.get(t);
  if (!w) {
    const around = t.kind === "category" ? "" : t.sub.replace(/Ort in der Gemeinde|Gemeinde|Kanton/, "");
    w = { name: fold(t.label).split(" "), around: fold(around).split(" ").filter(Boolean) };
    folded.set(t, w);
  }
  return w;
}

function score(words: string[], t: Target): number {
  const { name, around } = wordsOf(t);
  let sum = 0;
  let named = false;
  for (const w of words) {
    const a = best(w, name);
    // Two letters for a canton ("SO") must be exact.
    const b = Math.min(Infinity, ...around.map((n) => (n.length <= 2 ? (n === w ? 0 : Infinity) : cost(w, n)))) + (t.kind === "canton" ? 0 : 3);
    if (a <= b && a < Infinity) named = true;
    sum += Math.min(a, b);
  }
  if (!named && t.kind !== "canton") sum += t.kind === "church" ? 1 : Infinity;
  // "stniklaus", "badammannsegg"
  const joined = cost(words.join(""), name.join(""));
  // A name with further words comes after the plain name: Ramiswil before Mümliswil-Ramiswil.
  return Math.min(sum + (name.length > words.length ? 0.4 : 0), words.length > 1 || name.length > 1 ? joined + 0.5 : Infinity);
}

export function suggest(index: Target[], query: string, counts?: Map<string, number>, limit = 8): Target[] {
  let words = fold(query).split(" ").filter(Boolean);
  const onlyCanton = words.length > 1 && (words[0] === "kanton" || words[0] === "kt");
  if (onlyCanton) words = words.slice(1);
  const strong = words.filter((w) => !FILLER.has(w));
  if (strong.length) words = strong;
  if (!words.length) return [];
  const hits = index
    .filter((t) => !onlyCanton || t.kind === "canton")
    .map((t) => ({ t, s: score(words, t), n: counts?.get(keyOf(t)) ?? 0 }))
    .filter((h) => h.s < Infinity);
  const top = Math.min(...hits.map((h) => h.s));
  return hits
    .filter((h) => h.s <= top + 5)
    .sort((a, b) => a.s - b.s || ORDER.indexOf(a.t.kind) - ORDER.indexOf(b.t.kind) || b.n - a.n || a.t.label.localeCompare(b.t.label, "de"))
    .slice(0, limit)
    .map((h) => h.t);
}

/** Every word must be in the text of the event. */
export function hasText(e: Event, text: string): boolean {
  const hay = (e.raw_text ?? "").toLowerCase();
  return text.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
}
