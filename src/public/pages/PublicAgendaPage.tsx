import { useEffect, useMemo, useState } from "react";
import "../theme.css";
import { useSelection } from "../../hooks/useSelection";
import type { Event } from "../../types";
import { PublicHeader } from "../components/PublicHeader";
import { PublicBottomNav } from "../components/PublicBottomNav";
import { MenuDrawer } from "../components/MenuDrawer";
import { DatePicker, OtherDays, PlacePicker } from "../components/Pickers";
import { SnippetSheet } from "../components/SnippetSheet";
import { EventDetail } from "../components/EventDetail";
import { EventsByDay } from "../components/EventsByDay";
import { FeaturedCard } from "../components/FeaturedCard";
import { Icon, HostGlyph } from "../icons";
import { villageTarget } from "../lib/search";
import { sortableTime, toIso } from "../dates";

export function PublicAgendaPage() {
  const s = useSelection();
  const { choice, anyDate } = s;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (ev: MediaQueryListEvent) => setDesktop(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const featured = useMemo(() => {
    if (s.changed && !(choice.preset === "all" && !choice.place && !choice.category && !choice.source && !choice.text && !choice.day)) return null;
    const now = new Date();
    const key = (e: Event) => `${e.iso_date}T${sortableTime(e.raw_time)}`;
    const nowKey = `${toIso(now)}T${now.toTimeString().slice(0, 5)}`;
    return anyDate.filter((e) => !e.cancelled && key(e) >= nowKey).sort((a, b) => key(a).localeCompare(key(b)))[0];
  }, [anyDate, choice, s.changed]);

  // An event stays open until place or kind no longer fit.
  const selectedEvent = anyDate.find((e) => e.id === selectedId) ?? null;

  const openEvent = (e: Event) => setSelectedId(e.id);
  const openParish = (e: Event) => {
    s.change({ place: villageTarget(e), text: undefined });
    setSelectedId(null);
  };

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
            <PlacePicker s={s} />
            <DatePicker s={s} />

            <aside className="note">
              <Icon name="info" size={16} />
              <p>
                Die Termine werden automatisch aus Pfarreiblättern und Pfarrei-Websites gelesen und mehrfach
                geprüft. Unklare Angaben veröffentlichen wir nicht, darum ist die Liste nicht vollständig. Bitte
                vergleichen Sie Zeit und Ort mit dem Ausschnitt oder der verlinkten Website. Für Fehler und
                kurzfristige Änderungen übernehmen wir keine Haftung.
              </p>
            </aside>

            {s.error != null && (
              <div className="empty">
                <p>Die Termine konnten nicht geladen werden.</p>
              </div>
            )}

            {featured && <FeaturedCard event={featured} onSelect={openEvent} />}

            <div className="count-row">
              <p className="n">{s.events.length === 1 ? "1 Termin" : `${s.events.length} Termine`}</p>
              {choice.place && (
                <p className="place">
                  {choice.place.label} · {choice.place.sub}
                </p>
              )}
            </div>

            {!s.loaded ? null : s.events.length === 0 ? (
              <div className="empty">
                <HostGlyph size={32} />
                <h2>Keine Termine</h2>
                <OtherDays s={s} />
                <button type="button" className="btn outline" style={{ marginTop: ".5rem" }} onClick={s.reset}>
                  Filter zurücksetzen
                </button>
              </div>
            ) : (
              <EventsByDay events={s.events.filter((e) => e.id !== featured?.id)} onSelect={openEvent} />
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
