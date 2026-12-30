import type { Event } from "../../types";
import { headingDate, isToday, sortableTime } from "../dates";
import { PublicEventCard } from "./PublicEventCard";

/** Cards under a heading for each day, so that a time never stands without its date. */
export function EventsByDay({ events, onSelect }: { events: Event[]; onSelect: (e: Event) => void }) {
  const key = (e: Event) => `${e.iso_date}T${sortableTime(e.raw_time)}`;
  const days = new Map<string, Event[]>();
  for (const e of [...events].sort((a, b) => key(a).localeCompare(key(b)))) {
    const list = days.get(e.iso_date!);
    if (list) list.push(e);
    else days.set(e.iso_date!, [e]);
  }
  return (
    <div style={{ marginTop: ".75rem", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {[...days].map(([iso, list]) => (
        <section className="section" key={iso}>
          <header className="section-head">
            <h2>{headingDate(iso)}</h2>
          </header>
          {isToday(iso) && <p className="today-label">Heute in den Pfarreien</p>}
          <ul className="cards">
            {list.map((e) => (
              <PublicEventCard key={e.id} event={e} onSelect={onSelect} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
