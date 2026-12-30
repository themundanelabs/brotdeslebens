import type { Event } from "../../types";
import { formatTimeCompact } from "../dates";
import { labels, sourceLine } from "../lib/source";
import { Icon, HostGlyph, isHostCategory } from "../icons";

interface Props {
  event: Event;
  onSelect: (e: Event) => void;
}

export function PublicEventCard({ event, onSelect }: Props) {
  const place = event.place ?? event.parish ?? "";
  return (
    <li>
      <button type="button" className={`card${event.cancelled ? " off-event" : ""}`} onClick={() => onSelect(event)}>
        <span className="time">
          <span className="t">{formatTimeCompact(event.raw_time)}</span>
          <span className="u">Uhr</span>
        </span>
        <span className="body">
          <span className="line">
            {isHostCategory(event.category) && <HostGlyph size={14} />}
            <span className="ev-title">{event.raw_event_type}</span>
          </span>
          {(event.cancelled || labels(event).length > 0) && (
            <span className="tags">
              {event.cancelled && <span className="tag bad">Fällt aus</span>}
              {labels(event).map((l) => (
                <span className="tag" key={l}>
                  {l}
                </span>
              ))}
            </span>
          )}
          <span className="meta">
            <Icon name="church" size={14} />
            {event.parish && <span>{event.parish}</span>}
            {event.document_region && (
              <>
                <span className="sep">·</span>
                <span>{event.document_region}</span>
              </>
            )}
            {place && (
              <>
                <span className="sep">·</span>
                <span className="trunc">{place}</span>
              </>
            )}
          </span>
          <span className="page">{sourceLine(event)}</span>
        </span>
      </button>
    </li>
  );
}
