/** One row of public/data/events.json, written by server/export.py. */
export interface Event {
  id: number;
  document_id: number;
  /** Canton, for example "SO". */
  document_region: string;
  document_ausgabe: string;
  /** Municipality. */
  region: string | null;
  /** Village. */
  parish: string | null;
  place: string | null;
  raw_date_text: string | null;
  iso_date: string | null;
  raw_time: string | null;
  end_time: string | null;
  raw_event_type: string | null;
  raw_text: string | null;
  details: string;
  page: number;
  category: string | null;
  map_location: string;
  lat: number;
  lon: number;
  /** The position is the village centre, not the building. */
  approximate: boolean;
  cancelled: boolean;
  language: string | null;
  confession: string | null;
  from_only: boolean;
  source_kind: "pdf" | "web";
  source_name: string;
  source_url: string | null;
  sources: string[];
  checked: string;
  has_snippet: boolean;
}

export interface Meta {
  documents: { id: number; region: string }[];
  parishes: string[];
  categories: string[];
  cantons: string[];
}

export interface EventFilters {
  document_id?: number;
  parish?: string;
  category?: string;
  search?: string;
  document_region?: string;
}

export interface MapLocation {
  place: string;
  lat: number;
  lon: number;
  approximate: boolean;
  events: Event[];
}

export interface MapLocations {
  locations: MapLocation[];
}
