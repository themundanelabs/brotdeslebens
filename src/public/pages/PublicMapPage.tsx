import { useEffect, useMemo, useState } from "react";
import "../theme.css";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { api } from "../../api/client";
import { usePoll } from "../../hooks/usePoll";
import type { Event, MapLocation } from "../../types";
import { PublicHeader } from "../components/PublicHeader";
import { PublicBottomNav } from "../components/PublicBottomNav";
import { MenuDrawer } from "../components/MenuDrawer";
import { SnippetSheet } from "../components/SnippetSheet";
import { EventDetail } from "../components/EventDetail";
import { PublicEventCard } from "../components/PublicEventCard";
import { PlaceSearch } from "../components/PlaceSearch";
import { Icon, HostGlyph } from "../icons";
import { currentPosition, nearby, RADII, type Point } from "../lib/nearby";
import { buildIndex, countTargets, isAt, placeLabel, villageTarget, type Target } from "../lib/search";
import { dayNumber, formatTimeCompact, monthShort, toIso, weekdayShort } from "../dates";

// Same rationale as the admin MapPage's CHURCH_ICON — an inline SVG
// rather than Leaflet's default marker image, since Vite doesn't
// reliably resolve Leaflet's bundled marker PNG paths. Tinted to the
// mockup's wine colour instead of admin's orange for visual consistency
// with the rest of the public site.
const CHURCH_ICON = L.divIcon({
  className: "",
  html: `<svg width="30" height="40" viewBox="0 0 30 40" xmlns="http://www.w3.org/2000/svg">
    <path d="M15 0C6.716 0 0 6.716 0 15c0 10.5 15 25 15 25s15-14.5 15-25C30 6.716 23.284 0 15 0z" fill="#6E2430"/>
    <g fill="white">
      <rect x="14" y="5" width="2" height="5"/>
      <rect x="12.3" y="7" width="5.4" height="1.6"/>
      <polygon points="15,9.5 8,15.5 22,15.5"/>
      <rect x="9" y="15.5" width="12" height="8.5"/>
      <rect x="13" y="19.5" width="4" height="4.5" fill="#6E2430"/>
    </g>
  </svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 40],
  popupAnchor: [0, -36],
});

const YOU_ICON = L.divIcon({
  className: "",
  html: '<div style="width:16px;height:16px;border-radius:50%;background:#0ea5e9;border:2px solid white;box-shadow:0 0 0 2px #0ea5e9;"></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const SOLOTHURN_CENTER: [number, number] = [47.29, 7.7];

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 12);
    } else {
      map.fitBounds(points, { padding: [32, 32] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points)]);
  return null;
}

function byLocation(events: Event[]): MapLocation[] {
  const grouped = new Map<string, MapLocation>();
  for (const e of events) {
    const loc = grouped.get(e.map_location);
    if (loc) loc.events.push(e);
    else grouped.set(e.map_location, { place: e.map_location, lat: e.lat, lon: e.lon, approximate: e.approximate, events: [e] });
  }
  return [...grouped.values()];
}

/** The next event that takes place at this location. */
function nextAt(events: Event[]): Event | undefined {
  const now = new Date();
  const key = `${toIso(now)}T${now.toTimeString().slice(0, 5)}`;
  return events.filter((e) => !e.cancelled && `${e.iso_date}T${e.raw_time}` >= key).sort((a, b) => `${a.iso_date}${a.raw_time}`.localeCompare(`${b.iso_date}${b.raw_time}`))[0];
}

export function PublicMapPage() {
  const [filter, setFilter] = useState<Target | null>(null);

  const [address, setAddress] = useState("");
  // Where the visitor is, from the device or from the address.
  const [here, setHere] = useState<{ point: Point; label: string; accuracy: number } | null>(null);
  const [radius, setRadius] = useState<number | null>(5);
  const [locating, setLocating] = useState<"device" | "address" | null>(null);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // The place whose event list is currently shown (sidebar/aside list or
  // mobile sheet) — distinct from selectedId (one event's detail): a
  // location with several Termine must show all of them, not jump
  // straight to just the next one.
  const [selectedPlace, setSelectedPlace] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 768px)").matches);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (ev: MediaQueryListEvent) => setDesktop(ev.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const { data } = usePoll(() => api.listEvents(), []);
  const todayIso = toIso(new Date());
  const upcoming = useMemo(() => (data ?? []).filter((e) => e.iso_date != null && e.iso_date >= todayIso), [data, todayIso]);
  const allEvents = useMemo(() => upcoming.filter((e) => !filter || isAt(e, filter)), [upcoming, filter]);
  const index = useMemo(() => buildIndex(upcoming).filter((t) => t.kind !== "category"), [upcoming]);
  const counts = useMemo(() => countTargets(upcoming), [upcoming]);
  const eventsById = useMemo(() => new Map(allEvents.map((e) => [e.id, e])), [allEvents]);
  const selectedEvent = selectedId != null ? eventsById.get(selectedId) ?? null : null;

  const locations = useMemo(() => byLocation(allEvents), [allEvents]);

  const near = useMemo(() => (here ? nearby(locations, here.point, radius) : null), [locations, here, radius]);
  const sorted: (MapLocation & { distanceKm?: number })[] = useMemo(
    () => near?.places ?? [...locations].sort((a, b) => a.place.localeCompare(b.place, "de")),
    [locations, near]
  );

  const points: Point[] = useMemo(
    () => [...(here ? [here.point] : []), ...sorted.map((l): Point => [l.lat, l.lon])],
    [sorted, here]
  );

  const locate = async (how: "device" | "address") => {
    const q = address.trim();
    if (locating || (how === "address" && !q)) return;
    setLocating(how);
    setLocateError(null);
    try {
      if (how === "device") {
        const p = await currentPosition();
        setHere({ ...p, label: "Ihr Standort" });
        setAddress("");
      } else {
        const { lat, lon } = await api.geocodeAddress(q).catch(() => {
          throw new Error("Adresse nicht gefunden. Bitte Strasse und Ort angeben.");
        });
        setHere({ point: [lat, lon], label: q, accuracy: 0 });
      }
      setFilter(null);
      setSelectedPlace(null);
      setSelectedId(null);
    } catch (e) {
      setLocateError((e as Error).message);
      setHere(null);
    } finally {
      setLocating(null);
    }
  };
  const leave = () => {
    setHere(null);
    setAddress("");
    setLocateError(null);
  };

  const openParish = (e: Event) => {
    setFilter(villageTarget(e) ?? null);
    leave();
    setSelectedId(null);
    setSelectedPlace(null);
  };

  const selectedLocation = selectedPlace ? sorted.find((l) => l.place === selectedPlace) ?? null : null;

  // loc.events (from getMapLocations) are lightweight MapEvent summaries —
  // resolve to the full Event objects (from listEvents) that PublicEventCard
  // needs, dropping any that fell out of the current filter set.
  const fullEvents = (loc: MapLocation): Event[] =>
    loc.events
      .map((e) => eventsById.get(e.id))
      .filter((e): e is Event => e != null)
      .sort((a, b) => `${a.iso_date ?? ""}${a.raw_time ?? ""}`.localeCompare(`${b.iso_date ?? ""}${b.raw_time ?? ""}`));

  return (
    <div className="bdl">
      <div className="wrap">
        <div className="col">
          <PublicHeader
            subtitle="Karte der Kirchen und Orte"
            showVerse={false}
            onOpenMenu={() => setMenuOpen(true)}
          />
          <main className="main">
            <PlaceSearch
              index={index}
              counts={counts}
              selected={filter && placeLabel(filter)}
              onPick={(t) => {
                setFilter(t);
                leave();
                setSelectedPlace(null);
                setSelectedId(null);
              }}
              onClear={() => setFilter(null)}
            />

            <button type="button" className="btn near-btn" disabled={locating != null} onClick={() => locate("device")}>
              <Icon name="locate" size={20} /> {locating === "device" ? "Standort wird bestimmt…" : "Kirchen in meiner Nähe"}
            </button>

            <form
              className="search address"
              onSubmit={(e) => {
                e.preventDefault();
                locate("address");
              }}
            >
              <span className="lead">
                <Icon name="pin" size={16} />
              </span>
              <input
                type="text"
                placeholder="oder Adresse eingeben"
                aria-label="Adresse, in deren Nähe gesucht wird"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <button type="submit" className="btn" disabled={locating != null || !address.trim()}>
                {locating === "address" ? "Suche…" : "Suchen"}
              </button>
            </form>
            {locateError && (
              <p className="sub" role="alert" style={{ color: "var(--wine)" }}>
                {locateError}
              </p>
            )}

            {here && near && (
              <div className="near-box" role="status">
                <p>
                  <strong>
                    {near.outside
                      ? `Im Umkreis von ${radius} km gibt es keine Orte mit Terminen. Das sind die nächsten:`
                      : `${sorted.length === 1 ? "1 Ort" : `${sorted.length} Orte`} ${radius ? `im Umkreis von ${radius} km` : "nach Entfernung"}`}
                  </strong>
                </p>
                <p className="sub">
                  {here.label}. Entfernung in Luftlinie.
                  {here.accuracy > 1000 ? ` Der Standort ist nur auf etwa ${Math.round(here.accuracy / 1000)} km genau.` : ""}
                </p>
                <div className="row tight no-scroll">
                  {[...RADII, null].map((r) => (
                    <button key={r ?? "all"} type="button" className={`chip ${radius === r ? "on" : "off"}`} aria-pressed={radius === r} onClick={() => setRadius(r)}>
                      {r ? `${r} km` : "Alle"}
                    </button>
                  ))}
                  <button type="button" className="chip reset" onClick={leave}>
                    Beenden
                  </button>
                </div>
              </div>
            )}

            <div className="map-card" style={{ marginTop: "1rem" }}>
              <MapContainer center={SOLOTHURN_CENTER} zoom={10} style={{ width: "100%", height: "360px" }}>
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <FitBounds points={points} />
                {here && (
                  <Marker position={here.point} icon={YOU_ICON} zIndexOffset={10000}>
                    <Popup>{here.label}</Popup>
                  </Marker>
                )}
                {sorted.map((loc) => (
                  <Marker key={loc.place} position={[loc.lat, loc.lon]} icon={CHURCH_ICON}>
                    <Popup>
                      <div style={{ display: "flex", flexDirection: "column", gap: "2px", fontSize: "12px" }}>
                        <strong>{loc.place}</strong>
                        {loc.events.map((e) => (
                          <button
                            key={e.id}
                            type="button"
                            onClick={() => {
                              setSelectedPlace(loc.place);
                              setSelectedId(e.id);
                            }}
                            style={{ textAlign: "left", background: "none", border: 0, padding: "2px 0", cursor: "pointer" }}
                          >
                            {e.raw_date_text} {e.raw_time && `· ${e.raw_time}`} · {e.cancelled ? "FÄLLT AUS: " : ""}
                            {e.raw_event_type}
                          </button>
                        ))}
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <ul className="map-list">
              {sorted.length === 0 && <p className="sub">Keine Orte für diese Auswahl.</p>}
              {sorted.map((loc) => {
                const n = nextAt(loc.events);
                return (
                  <li key={loc.place}>
                    <button
                      type="button"
                      className={`map-item${selectedPlace === loc.place ? " on" : ""}`}
                      onClick={() => {
                        setSelectedPlace(loc.place);
                        setSelectedId(null);
                      }}
                    >
                      <span className="pin">
                        <Icon name="pin" size={16} />
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span className="nm">{loc.place}</span>
                        <span className="ch">
                          {loc.events.length} {loc.events.length === 1 ? "Termin" : "Termine"}
                          {loc.approximate && loc.distanceKm == null ? " · Position ungefähr" : ""}
                          {loc.distanceKm != null ? ` · ${loc.approximate ? "ca. " : ""}${loc.distanceKm.toFixed(1)} km` : ""}
                        </span>
                      </span>
                      <span className="nx">
                        {n ? (
                          <>
                            <span className="t">{formatTimeCompact(n.raw_time)}</span>
                            <span className="l">
                              {weekdayShort(n.iso_date!)} {dayNumber(n.iso_date!)}. {monthShort(n.iso_date!)}
                            </span>
                          </>
                        ) : (
                          <span className="l">—</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </main>
        </div>

        <aside className="aside">
          {selectedEvent ? (
            <div className="aside-card">
              {selectedPlace && (
                <button
                  type="button"
                  className="btn secondary"
                  style={{ marginBottom: ".75rem" }}
                  onClick={() => setSelectedId(null)}
                >
                  <Icon name="left" size={16} /> Zurück zu {selectedPlace}
                </button>
              )}
              <p className="display" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                Termin
              </p>
              <div style={{ marginTop: ".75rem" }}>
                <EventDetail event={selectedEvent} onOpenParish={openParish} />
              </div>
            </div>
          ) : selectedLocation ? (
            <div className="aside-card">
              <p className="display" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                {selectedLocation.place}
              </p>
              <p className="sub" style={{ marginTop: ".25rem" }}>
                {selectedLocation.events.length}{" "}
                {selectedLocation.events.length === 1 ? "Termin" : "Termine"}
              </p>
              <ul className="cards" style={{ marginTop: ".75rem" }}>
                {fullEvents(selectedLocation).map((e) => (
                  <PublicEventCard key={e.id} event={e} onSelect={(ev) => setSelectedId(ev.id)} />
                ))}
              </ul>
            </div>
          ) : (
            <div className="aside-empty">
              <HostGlyph size={32} />
              <h2>Ort auswählen</h2>
              <p>Wählen Sie einen Ort, um alle Termine zu sehen.</p>
            </div>
          )}
        </aside>
      </div>

      {!desktop && <PublicBottomNav />}
      {!desktop && !selectedEvent && selectedLocation && (
        <>
          <div className="overlay" onClick={() => setSelectedPlace(null)} />
          <div className="sheet" role="dialog" aria-label={selectedLocation.place}>
            <div className="handle" />
            <div className="sheet-head">
              <h2 className="display">{selectedLocation.place}</h2>
              <button
                type="button"
                className="icon-btn ghost"
                onClick={() => setSelectedPlace(null)}
                aria-label="Schliessen"
              >
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="sheet-body">
              <p className="sub">
                {selectedLocation.events.length}{" "}
                {selectedLocation.events.length === 1 ? "Termin" : "Termine"}
              </p>
              <ul className="cards" style={{ marginTop: ".75rem" }}>
                {fullEvents(selectedLocation).map((e) => (
                  <PublicEventCard key={e.id} event={e} onSelect={(ev) => setSelectedId(ev.id)} />
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
      {!desktop && (
        <SnippetSheet event={selectedEvent} onClose={() => setSelectedId(null)} onOpenParish={openParish} />
      )}
      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
}
