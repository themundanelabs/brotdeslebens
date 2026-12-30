import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceKm, nearby } from "../src/public/lib/nearby.ts";
const OLTEN = [47.35, 7.9], P = [{ n: "Zug", lat: 47.1662, lon: 8.5155 }, { n: "Solothurn", lat: 47.2083, lon: 7.5379 }, { n: "Trimbach", lat: 47.3655, lon: 7.8855 }];
test("distance Bern-Zürich is about 95 km", () => assert.ok(Math.abs(distanceKm([46.948, 7.4474], [47.3769, 8.5417]) - 95) < 2));
test("only places inside the radius", () => { const r = nearby(P, OLTEN, 5); assert.deepEqual([r.places.map((p) => p.n), r.outside], [["Trimbach"], false]); });
test("no radius: all, nearest first", () => assert.deepEqual(nearby(P, OLTEN, null).places.map((p) => p.n), ["Trimbach", "Solothurn", "Zug"]));
test("far away: the nearest ones, marked as outside", () => { const r = nearby(P, [46.2044, 6.1432], 10); assert.equal(r.outside, true); assert.equal(r.places[0].n, "Solothurn"); });
test("no places at all", () => assert.deepEqual(nearby([], OLTEN, 10), { places: [], outside: false }));
