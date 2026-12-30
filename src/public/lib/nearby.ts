export type Point = [number, number];
export const RADII = [5, 10, 25] as const;

/** Distance as the crow flies. */
export function distanceKm(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Places inside the radius, nearest first. If there are none, the five nearest ones, marked as outside. */
export function nearby<T extends { lat: number; lon: number }>(places: T[], from: Point, radius: number | null) {
  const all = places.map((p) => ({ ...p, distanceKm: distanceKm(from, [p.lat, p.lon]) })).sort((a, b) => a.distanceKm - b.distanceKm);
  const inside = radius === null ? all : all.filter((p) => p.distanceKm <= radius);
  return inside.length || !all.length ? { places: inside, outside: false } : { places: all.slice(0, 5), outside: true };
}

export interface Position {
  point: Point;
  /** Uncertainty in metres. */
  accuracy: number;
}

const ask = (precise: boolean, timeout: number) =>
  new Promise<Position>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ point: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy }),
      reject,
      { enableHighAccuracy: precise, timeout, maximumAge: 0 }
    )
  );

/** The position of the device. It stays in the browser. Throws a text for the visitor. */
export async function currentPosition(): Promise<Position> {
  if (!("geolocation" in navigator)) throw new Error("Dieses Gerät kann den Standort nicht bestimmen. Bitte eine Adresse eingeben.");
  try {
    // Without GPS reception (indoors) the network position is good enough.
    return await ask(true, 10_000).catch((e: GeolocationPositionError) => (e.code === 1 ? Promise.reject(e) : ask(false, 10_000)));
  } catch (e) {
    throw new Error(
      (e as GeolocationPositionError).code === 1
        ? "Der Standort ist für diese Website gesperrt. Bitte in den Einstellungen des Browsers erlauben oder eine Adresse eingeben."
        : "Der Standort konnte nicht bestimmt werden. Bitte noch einmal versuchen oder eine Adresse eingeben."
    );
  }
}
