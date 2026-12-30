/** All data comes from one file, data/events.json. There is no server behind the website. */
import type { Event, EventFilters, MapLocation, MapLocations, Meta } from "../types";
import { ApiError } from "./errors";

let cached: Promise<Event[]> | null = null;

function load(): Promise<Event[]> {
  if (!cached) {
    cached = fetch(`${import.meta.env.BASE_URL}data/events.json`, { cache: "no-cache" }).then((res) => {
      if (!res.ok) throw new ApiError(res.status, "Could not load data/events.json");
      return res.json() as Promise<Event[]>;
    });
    cached.catch(() => (cached = null));
  }
  return cached;
}

type Key = keyof EventFilters;

/** Each list of options reflects every other active filter, but not its own. */
function matches(e: Event, f: EventFilters, skip?: Key): boolean {
  if (f.document_id != null && skip !== "document_id" && e.document_id !== f.document_id) return false;
  if (f.document_region && skip !== "document_region" && e.document_region !== f.document_region) return false;
  if (f.parish && skip !== "parish" && e.parish !== f.parish) return false;
  if (f.category && skip !== "category" && e.category !== f.category) return false;
  if (f.search) {
    const text = (e.raw_text ?? "").toLowerCase();
    if (!f.search.toLowerCase().split(/\s+/).every((w) => text.includes(w))) return false;
  }
  return true;
}

const distinct = (values: (string | null)[]) =>
  [...new Set(values.filter((v): v is string => v != null))].sort((a, b) => a.localeCompare(b, "de"));

export const api = {
  listEvents: async (f: EventFilters): Promise<Event[]> => (await load()).filter((e) => matches(e, f)),

  getMeta: async (f: EventFilters): Promise<Meta> => {
    const all = await load();
    const docs = new Map(all.filter((e) => matches(e, f, "document_id")).map((e) => [e.document_id, e.document_ausgabe]));
    return {
      documents: [...docs].map(([id, region]) => ({ id, region })).sort((a, b) => a.region.localeCompare(b.region, "de")),
      cantons: distinct(all.filter((e) => matches(e, f, "document_region")).map((e) => e.document_region)),
      parishes: distinct(all.filter((e) => matches(e, f, "parish")).map((e) => e.parish)),
      categories: distinct(all.filter((e) => matches(e, f, "category")).map((e) => e.category)),
    };
  },

  getMapLocations: async (f: EventFilters): Promise<MapLocations> => {
    const grouped = new Map<string, MapLocation>();
    for (const e of (await load()).filter((ev) => matches(ev, f))) {
      const loc = grouped.get(e.map_location);
      if (loc) loc.events.push(e);
      else grouped.set(e.map_location, { place: e.map_location, lat: e.lat, lon: e.lon, approximate: e.approximate, events: [e] });
    }
    return { locations: [...grouped.values()] };
  },

  /** One search per click, sent from the visitor's browser to OpenStreetMap. */
  geocodeAddress: async (address: string): Promise<{ lat: number; lon: number }> => {
    const params = new URLSearchParams({ q: address, countrycodes: "ch", format: "json", limit: "1" });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
    if (!res.ok) throw new ApiError(res.status, "Could not reach the address service");
    const hits = (await res.json()) as { lat: string; lon: string }[];
    if (!hits.length) throw new ApiError(404, "Address not found");
    return { lat: parseFloat(hits[0].lat), lon: parseFloat(hits[0].lon) };
  },
};
