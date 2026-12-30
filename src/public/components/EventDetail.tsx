import { Icon } from "../icons";
import { downloadIcs } from "../lib/ics";
import { shareOrCopy, formatEvent } from "../../lib/share";
import { longDate } from "../dates";
import { checkedLine, labels, sourceLine, timeRange } from "../lib/source";
import type { Event } from "../../types";

interface Props {
  event: Event;
  onOpenParish?: (parish: string) => void;
}

export function EventDetail({ event, onOpenParish }: Props) {
  const place = event.place ?? event.parish ?? "";
  const mapsQuery = encodeURIComponent([event.place, event.parish].filter(Boolean).join(", "));

  return (
    <div className="detail">
      <div>
        <p className="eyebrow">
          {event.iso_date ? longDate(event.iso_date) : event.raw_date_text} · {timeRange(event)}
        </p>
        <h2>{event.raw_event_type ?? "Gottesdienst"}</h2>
        <div className="place-row">
          <Icon name="church" size={16} />
          <div>
            <p style={{ fontWeight: 500, lineHeight: 1.35 }}>{place}</p>
            <p className="sub">
              {event.parish}
              {event.region && event.region !== event.parish ? `, Gemeinde ${event.region}` : ""}
              {event.approximate ? " (Position auf der Karte ungefähr)" : ""}
            </p>
          </div>
        </div>
        <p className="sub">
          {[event.category, ...labels(event), event.document_region].filter(Boolean).join(" · ")}
        </p>
      </div>

      {event.cancelled && (
        <p className="cancel-box" role="status">
          <strong>Dieser Anlass fällt aus.</strong>
        </p>
      )}

      {event.has_snippet ? (
        <article className="clip">
          <img className="clip-photo" src={`${import.meta.env.BASE_URL}data/snippets/${event.id}.jpg`} alt={`Ausschnitt aus: ${sourceLine(event)}`} />
          <header className="clip-head">
            <p className="clip-k">{event.source_name}</p>
            <div className="clip-row">
              <p className="nm">{event.document_ausgabe}</p>
              <p className="pg">Seite {event.page + 1}</p>
            </div>
          </header>
        </article>
      ) : (
        event.details && <p>{event.details}</p>
      )}
      <p className="sub">
        Quelle: {event.sources.join(" und ")}. Zuletzt geprüft am {checkedLine(event)}.
        {event.source_url && (
          <>
            {" "}
            <a href={event.source_url} target="_blank" rel="noreferrer">
              Eintrag auf der Website öffnen
            </a>
          </>
        )}
      </p>

      <div className="actions">
        <button
          type="button"
          className="btn secondary"
          onClick={() => shareOrCopy(formatEvent(event), event.raw_event_type ?? "Gottesdienst")}
        >
          <Icon name="share" size={16} /> Teilen
        </button>
        <button type="button" className="btn secondary" onClick={() => downloadIcs(event)}>
          <Icon name="pluscal" size={16} /> Kalender
        </button>
        <a
          className="btn secondary"
          href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="pin" size={16} /> Route
        </a>
      </div>

      {event.parish && onOpenParish && (
        <button type="button" className="parish-btn" onClick={() => onOpenParish(event.parish!)}>
          Alle Termine in {event.parish}
        </button>
      )}

      <p className="disclaimer">
        Angaben ohne Gewähr. Kurzfristige Änderungen finden Sie bei der Pfarrei.
      </p>
    </div>
  );
}
