import { useEffect, useMemo, useState } from "react";
import "../theme.css";
import { api } from "../../api/client";
import { usePoll } from "../../hooks/usePoll";
import type { Event } from "../../types";
import { PublicHeader } from "../components/PublicHeader";
import { PublicBottomNav } from "../components/PublicBottomNav";
import { MenuDrawer } from "../components/MenuDrawer";
import { PlaceSearch } from "../components/PlaceSearch";
import { SnippetSheet } from "../components/SnippetSheet";
import { EventDetail } from "../components/EventDetail";
import { DayStrip } from "../components/DayStrip";
import { PublicEventCard } from "../components/PublicEventCard";
import { FeaturedCard } from "../components/FeaturedCard";
import { Icon, HostGlyph } from "../icons";
import { buildIndex, countTargets, hasText, isAt, placeLabel, villageTarget, type Target } from "../lib/search";
import { headingDate, isToday, sortableTime, toIso } from "../dates";

type Preset = "today" | "week" | "all";

interface Filters {
  place?: Target;
  category?: string;
  source?: string;
  text?: string;
}

/** The two kinds most visitors look for come first in the list. */
const FIRST = ["Eucharistiefeier", "Anderer oder ökumenischer Gottesdienst"];
const rank = (c: string) => (FIRST.includes(c) ? FIRST.indexOf(c) : FIRST.length);
const byRank = (a: string, b: string) => rank(a) - rank(b) || a.localeCompare(b, "de");

const matches = (e: Event, f: Filters) =>
  (!f.place || isAt(e, f.place)) && (!f.category || e.category === f.category) && (!f.source || e.document_ausgabe === f.source) && (!f.text || hasText(e, f.text));

export function PublicAgendaPage() {
  const [filters, setFilters] = useState<Filters>({});
  const [preset, setPreset] = useState<Preset>("week");
  const [day, setDay] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (ev: MediaQueryListEvent) => setDesktop(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const { data, error } = usePoll(() => api.listEvents(), []);

  const now = new Date();
  const todayIso = toIso(now);
  const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  weekEnd.setDate(weekEnd.getDate() + 7);

  const upcoming = useMemo(() => (data ?? []).filter((e) => e.iso_date != null && e.iso_date >= todayIso), [data, todayIso]);
  const allEvents = useMemo(() => data && upcoming.filter((e) => matches(e, filters)), [data, upcoming, filters]);

  const inDates = useMemo(() => {
    const end = toIso(weekEnd);
    return (e: Event) => (day ? e.iso_date === day : preset === "today" ? e.iso_date === todayIso : preset === "all" || e.iso_date! < end);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset, day, todayIso]);
  const dateFiltered = useMemo(() => (allEvents ?? []).filter(inDates), [allEvents, inDates]);

  const index = useMemo(() => buildIndex(upcoming), [upcoming]);
  // The numbers in the suggestions: for the chosen dates, kind and source, whatever place is set now.
  const pool = useMemo(
    () => upcoming.filter((e) => inDates(e) && matches(e, { category: filters.category, source: filters.source })),
    [upcoming, inDates, filters.category, filters.source]
  );
  const targetCounts = useMemo(() => countTargets(pool), [pool]);
  const categories = useMemo(() => [...new Set(upcoming.map((e) => e.category!))].sort(byRank), [upcoming]);
  const sources = useMemo(() => [...new Set(upcoming.map((e) => e.document_ausgabe))].sort((a, b) => a.localeCompare(b, "de")), [upcoming]);

  const sorted = useMemo(
    () =>
      [...dateFiltered].sort((a, b) => {
        const ak = `${a.iso_date ?? ""}T${sortableTime(a.raw_time)}`;
        const bk = `${b.iso_date ?? ""}T${sortableTime(b.raw_time)}`;
        return ak.localeCompare(bk);
      }),
    [dateFiltered]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of allEvents ?? []) {
      if (!e.iso_date) continue;
      map[e.iso_date] = (map[e.iso_date] ?? 0) + 1;
    }
    return map;
  }, [allEvents]);

  const featured = useMemo(() => {
    if (Object.values(filters).some(Boolean) || preset === "today" || day) return null;
    const nowKey = `${todayIso}T${sortableTime(now.toTimeString().slice(0, 5))}`;
    return (allEvents ?? [])
      .filter((e) => !e.cancelled && e.iso_date != null && `${e.iso_date}T${sortableTime(e.raw_time)}` >= nowKey)
      .sort((a, b) => `${a.iso_date}T${sortableTime(a.raw_time)}`.localeCompare(`${b.iso_date}T${sortableTime(b.raw_time)}`))[0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allEvents, filters, preset, day, todayIso]);

  useEffect(() => {
    if (allEvents && selectedId != null && !allEvents.some((e) => e.id === selectedId)) {
      setSelectedId(null);
    }
  }, [allEvents, selectedId]);

  const otherDays = allEvents?.length ?? 0; // used when the chosen dates have no event
  const selectedEvent = allEvents?.find((e) => e.id === selectedId) ?? null;

  const openEvent = (e: Event) => setSelectedId(e.id);
  const openParish = (e: Event) => {
    setFilters((f) => ({ ...f, place: villageTarget(e), text: undefined }));
    setSelectedId(null);
  };
  const pick = (t: Target) => setFilters((f) => (t.kind === "category" ? { ...f, category: t.value } : { ...f, place: t, text: undefined }));
  const clearFilters = () => {
    setFilters({});
    setPreset("week");
    setDay(null);
  };

  const listForCards = featured ? sorted.filter((e) => e.id !== featured.id) : sorted;
  const grouped = new Map<string, Event[]>();
  for (const e of listForCards) {
    if (!e.iso_date) continue;
    if (!grouped.has(e.iso_date)) grouped.set(e.iso_date, []);
    grouped.get(e.iso_date)!.push(e);
  }

  const filtered = Object.values(filters).some(Boolean) || preset !== "week" || day != null;
  const placeName = filters.place && placeLabel(filters.place);

  return (
    <div className="bdl">
      <div className="wrap">
        <div className="col">
          <PublicHeader
            subtitle="Kirchenblatt Agenda"
            showVerse
            onOpenMenu={() => setMenuOpen(true)}
          />
          <main className="main">
            <PlaceSearch
              index={index}
              counts={targetCounts}
              selected={placeName ?? (filters.text ? `«${filters.text}»` : null)}
              onPick={pick}
              onClear={() => setFilters((f) => ({ ...f, place: undefined, text: undefined }))}
              text={{
                count: (q) => pool.filter((e) => hasText(e, q)).length,
                onPick: (q) => setFilters((f) => ({ ...f, place: undefined, text: q })),
              }}
            />

            <div className="row no-scroll">
              <button
                type="button"
                className={`chip ${preset === "today" && !day ? "on" : "off"}`}
                onClick={() => {
                  setPreset("today");
                  setDay(null);
                }}
              >
                Heute
              </button>
              <button
                type="button"
                className={`chip ${preset === "week" && !day ? "on" : "off"}`}
                onClick={() => {
                  setPreset("week");
                  setDay(null);
                }}
              >
                7 Tage
              </button>
              <button
                type="button"
                className={`chip ${preset === "all" && !day ? "on" : "off"}`}
                onClick={() => {
                  setPreset("all");
                  setDay(null);
                }}
              >
                Alle Daten
              </button>
              {filtered && (
                <button type="button" className="chip reset" onClick={clearFilters}>
                  Zurücksetzen
                </button>
              )}
            </div>

            <DayStrip selectedDay={day ?? (preset === "today" ? todayIso : null)} counts={counts} onSelect={setDay} />

            <div className="selects">
              <select
                className={`select-chip${filters.category ? " active" : ""}`}
                value={filters.category ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value || undefined }))}
                aria-label="Art der Feier"
              >
                <option value="">Alle Feiern</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                className={`select-chip${filters.source ? " active" : ""}`}
                value={filters.source ?? ""}
                onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value || undefined }))}
                aria-label="Quelle"
              >
                <option value="">Alle Quellen</option>
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <aside className="note">
              <Icon name="info" size={16} />
              <p>
                Die Termine werden automatisch aus Pfarreiblättern und Pfarrei-Websites gelesen und mehrfach
                geprüft. Unklare Angaben veröffentlichen wir nicht, darum ist die Liste nicht vollständig. Bitte
                vergleichen Sie Zeit und Ort mit dem Ausschnitt oder der verlinkten Website. Für Fehler und
                kurzfristige Änderungen übernehmen wir keine Haftung.
              </p>
            </aside>

            {error != null && (
              <div className="empty">
                <p>Die Termine konnten nicht geladen werden.</p>
              </div>
            )}

            {featured && <FeaturedCard event={featured} onSelect={openEvent} />}

            <div className="count-row">
              <p className="n">{sorted.length === 1 ? "1 Termin" : `${sorted.length} Termine`}</p>
              {filters.place && (
                <p className="place">
                  {filters.place.label} · {filters.place.sub}
                </p>
              )}
            </div>

            {sorted.length === 0 ? (
              <div className="empty">
                <HostGlyph size={32} />
                <h2>Keine Termine</h2>
                <p>
                  Für diese Auswahl ist nichts eingetragen.
                  {otherDays > 0 ? ` An anderen Tagen gibt es ${otherDays === 1 ? "einen Termin" : `${otherDays} Termine`}.` : " Bitte Ort oder Art der Feier anpassen."}
                </p>
                {otherDays > 0 && (
                  <button
                    type="button"
                    className="btn"
                    style={{ marginTop: "1rem" }}
                    onClick={() => {
                      setPreset("all");
                      setDay(null);
                    }}
                  >
                    Alle Daten anzeigen ({otherDays})
                  </button>
                )}
                <button type="button" className="btn outline" style={{ marginTop: ".5rem" }} onClick={clearFilters}>
                  Filter zurücksetzen
                </button>
              </div>
            ) : (
              <div style={{ marginTop: ".75rem", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {[...grouped.entries()].map(([iso, events]) => (
                  <section className="section" key={iso}>
                    <header className="section-head">
                      <h2>{headingDate(iso)}</h2>
                    </header>
                    {isToday(iso) && <p className="today-label">Heute in den Pfarreien</p>}
                    <ul className="cards">
                      {events.map((e) => (
                        <PublicEventCard key={e.id} event={e} onSelect={openEvent} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </main>
        </div>

        <aside className="aside">
          {selectedEvent ? (
            <div className="aside-card">
              <p className="display" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                Termin
              </p>
              <div style={{ marginTop: ".75rem" }}>
                <EventDetail event={selectedEvent} onOpenParish={openParish} />
              </div>
            </div>
          ) : (
            <div className="aside-empty">
              <HostGlyph size={32} />
              <h2>Termin auswählen</h2>
              <p>Wählen Sie einen Gottesdienst, um den Ausschnitt aus der Quelle zu lesen.</p>
            </div>
          )}
        </aside>
      </div>

      {!desktop && <PublicBottomNav />}
      {!desktop && <SnippetSheet event={selectedEvent} onClose={() => setSelectedId(null)} onOpenParish={openParish} />}
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}
