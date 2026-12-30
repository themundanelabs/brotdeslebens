/** All data comes from one file, data/events.json. There is no server behind the website. */
import type { Event } from "../types";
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

export const api = {
  listEvents: load,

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
