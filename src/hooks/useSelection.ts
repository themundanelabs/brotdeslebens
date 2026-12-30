import { useEffect, useMemo, useState } from "react";
import type { Event } from "../types";
import { api } from "../api/client";
import { usePoll } from "./usePoll";
import { toIso } from "../public/dates";
import { buildIndex, countTargets, hasText, isAt, type Target } from "../public/lib/search";

export type Preset = "today" | "tomorrow" | "week" | "all";
export interface Choice {
  place?: Target;
  category?: string;
  source?: string;
  text?: string;
  preset: Preset;
  /** One day from the date bar; it replaces the preset. */
  day?: string;
}
const START: Choice = { preset: "week" };
// Kept while the page is open, so list and map show the same choice.
let kept: Choice = START;

/** The two kinds most visitors look for come first in the list. */
const FIRST = ["Eucharistiefeier", "Anderer oder ökumenischer Gottesdienst"];
const rank = (c: string) => (FIRST.includes(c) ? FIRST.indexOf(c) : FIRST.length);
const byRank = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b, "de");

const inDays = (n: number) => {
  const now = new Date();
  return toIso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
};

/** Place, date and kind of celebration: the same choice for the list and the map. */
export function useSelection() {
  const [choice, setChoice] = useState<Choice>(kept);
  useEffect(() => {
    kept = choice;
  }, [choice]);
  const change = (patch: Partial<Choice>) => setChoice((c) => ({ ...c, ...patch }));

  const { data, error } = usePoll(() => api.listEvents(), []);
  const today = inDays(0);
  const { place, category, source, text, preset, day } = choice;

  const upcoming = useMemo(() => (data ?? []).filter((e) => e.iso_date != null && e.iso_date >= today), [data, today]);
  /** Place and kind fit, on any date. */
  const anyDate = useMemo(
    () => upcoming.filter((e) => (!place || isAt(e, place)) && (!category || e.category === category) && (!source || e.document_ausgabe === source) && (!text || hasText(e, text))),
    [upcoming, place, category, source, text]
  );
  const oneDay = day ?? (preset === "today" ? today : preset === "tomorrow" ? inDays(1) : null);
  const inDates = useMemo(() => {
    const end = inDays(7);
    return (e: Event) => (oneDay ? e.iso_date === oneDay : preset === "all" || e.iso_date! < end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oneDay, preset, today]);
  const events = useMemo(() => anyDate.filter(inDates), [anyDate, inDates]);

  // The numbers in the suggestions: for the chosen dates, kind and source, whatever place is set now.
  const pool = useMemo(
    () => upcoming.filter((e) => inDates(e) && (!category || e.category === category) && (!source || e.document_ausgabe === source)),
    [upcoming, inDates, category, source]
  );
  const perDay = useMemo(() => {
    const n: Record<string, number> = {};
    for (const e of anyDate) n[e.iso_date!] = (n[e.iso_date!] ?? 0) + 1;
    return n;
  }, [anyDate]);

  return {
    choice,
    change,
    reset: () => setChoice(START),
    changed: !!(place || category || source || text || day) || preset !== START.preset,
    loaded: data !== undefined,
    error,
    events,
    anyDate,
    pool,
    perDay,
    oneDay,
    index: useMemo(() => buildIndex(upcoming), [upcoming]),
    counts: useMemo(() => countTargets(pool), [pool]),
    categories: useMemo(() => [...new Set(upcoming.map((e) => e.category!))].sort(byRank), [upcoming]),
    sources: useMemo(() => [...new Set(upcoming.map((e) => e.document_ausgabe))].sort((a, b) => a.localeCompare(b, "de")), [upcoming]),
  };
}
export type Selection = ReturnType<typeof useSelection>;
