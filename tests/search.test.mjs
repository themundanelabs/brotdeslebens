// node --test website/tests   (uses the exported data of the website)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildIndex, suggest, isAt, targetsOf, keyOf, countTargets } from "../src/public/lib/search.ts";

const events = JSON.parse(readFileSync(new URL("./places.json", import.meta.url)));
const index = buildIndex(events);
const counts = countTargets(events);
const first = (q) => { const t = suggest(index, q, counts)[0]; return t && `${t.kind}:${t.label}`; };

for (const [q, want] of Object.entries({
  "Olten": "municipality:Olten", "oltn": "municipality:Olten", "Haegendorf": "municipality:Hägendorf", "hagendorf": "municipality:Hägendorf",
  "Hagendorn": "village:Hagendorn", "solotur": "municipality:Solothurn", "Solothrun": "municipality:Solothurn", "kanton soloturn": "canton:Solothurn",
  "kanton zuk": "canton:Zug", "zuk": "municipality:Zug", "SO": "canton:Solothurn", "zg": "canton:Zug", "baselland": "canton:Basel-Landschaft", "Rotkreutz": "village:Rotkreuz", "rot kreuz": "village:Rotkreuz",
  "niederbuchsitten": "municipality:Niederbuchsiten", "Oberaegeri": "municipality:Oberägeri", "unterägri": "municipality:Unterägeri",
  "Wangen": "village:Wangen", "wangen bei olten": "municipality:Wangen bei Olten", "sankt ursen": "church:St.-Ursen-Kathedrale", "Mariastein": "village:Mariastein",
  "eucharisti": "category:Eucharistiefeier", "rosenkrantz": "category:Rosenkranz", "balstal": "municipality:Balsthal", "Kapel": "municipality:Kappel",
})) test(`${q} -> ${want}`, () => assert.equal(first(q), want));

test("a town also lists its churches", () => assert.ok(suggest(index, "Olten", counts).some((t) => t.kind === "church" && t.sub.startsWith("Olten"))));
test("church and town together", () => { const t = suggest(index, "kirche rotkreuz", counts)[0]; assert.equal(t.kind, "church"); assert.match(t.sub, /^Rotkreuz/); });
test("similar names are both offered", () => { const l = suggest(index, "Hagendor", counts).map((t) => t.label); assert.ok(l.includes("Hägendorf") && l.includes("Hagendorn")); });
for (const q of ["xqzvw", "Lausanne", "Chur", "  ", "?"]) test(`nothing for "${q}"`, () => assert.deepEqual(suggest(index, q, counts), []));
test("each target finds exactly its own events", () => { for (const t of index) for (const e of events) assert.equal(isAt(e, t), targetsOf(e).some((x) => keyOf(x) === keyOf(t))); });

const places = index.filter((t) => t.kind === "municipality" || t.kind === "village");
test("every place is found first by its own name", () => { for (const t of places) { const s = suggest(index, t.label, counts)[0]; assert.equal(s.label, t.label); } });
test("every place is found with one typing mistake", () => {
  let n = 0, top = 0; const lost = [];
  for (const t of places) {
    const w = t.label; if (w.length < 5) continue;
    for (let i = 0; i < w.length; i++) {
      if (!/\p{L}/u.test(w[i])) continue;
      const kinds = [w.slice(0, i) + w.slice(i + 1), w.slice(0, i) + w[i] + w.slice(i), w.slice(0, i) + "x" + w.slice(i + 1)];
      if (i + 1 < w.length) kinds.push(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
      for (const q of kinds) { n++; const s = suggest(index, q, counts); if (s[0]?.label === w) top++; if (!s.some((x) => x.label === w)) lost.push(`${w}: ${q}`); }
    }
  }
  console.log(`${n} misspellings, ${top} on place one, ${lost.length} not offered`, lost.slice(0, 12));
  assert.ok(lost.length <= n * 0.01 && top >= n * 0.94);
});
