import type { Preset, Selection } from "../../hooks/useSelection";
import { hasText, placeLabel } from "../lib/search";
import { DayStrip } from "./DayStrip";
import { PlaceSearch } from "./PlaceSearch";

/** The search box for places. */
export function PlacePicker({ s, onPlace }: { s: Selection; onPlace?: () => void }) {
  const { place, text } = s.choice;
  return (
    <PlaceSearch
      index={s.index}
      counts={s.counts}
      selected={place ? placeLabel(place) : text ? `«${text}»` : null}
      onPick={(t) => {
        if (t.kind === "category") s.change({ category: t.value });
        else {
          s.change({ place: t, text: undefined });
          onPlace?.();
        }
      }}
      onClear={() => s.change({ place: undefined, text: undefined })}
      text={{
        count: (q) => s.pool.filter((e) => hasText(e, q)).length,
        onPick: (q) => s.change({ place: undefined, text: q }),
      }}
    />
  );
}

const PRESETS: [Preset, string][] = [
  ["today", "Heute"],
  ["tomorrow", "Morgen"],
  ["week", "7 Tage"],
  ["all", "Alle Daten"],
];

function Select({ label, all, value, options, onChange }: { label: string; all: string; value?: string; options: string[]; onChange: (v?: string) => void }) {
  return (
    <select className={`select-chip${value ? " active" : ""}`} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} aria-label={label}>
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Date, kind of celebration and source. */
export function DatePicker({ s, onReset }: { s: Selection; onReset?: () => void }) {
  const { preset, day, category, source } = s.choice;
  return (
    <>
      <div className="row no-scroll">
        {PRESETS.map(([p, label]) => (
          <button key={p} type="button" className={`chip ${preset === p && !day ? "on" : "off"}`} aria-pressed={preset === p && !day} onClick={() => s.change({ preset: p, day: undefined })}>
            {label}
          </button>
        ))}
        {s.changed && (
          <button
            type="button"
            className="chip reset"
            onClick={() => {
              s.reset();
              onReset?.();
            }}
          >
            Zurücksetzen
          </button>
        )}
      </div>
      <DayStrip selectedDay={s.oneDay} counts={s.perDay} onSelect={(iso) => s.change({ day: iso })} />
      <div className="selects">
        <Select label="Art der Feier" all="Alle Feiern" value={category} options={s.categories} onChange={(v) => s.change({ category: v })} />
        <Select label="Quelle" all="Alle Quellen" value={source} options={s.sources} onChange={(v) => s.change({ source: v })} />
      </div>
    </>
  );
}

/** Offered when the chosen dates have no event but other dates do. */
export function OtherDays({ s }: { s: Selection }) {
  const n = s.anyDate.length;
  return (
    <>
      <p>
        Für diese Auswahl ist nichts eingetragen.
        {n > 0 ? ` An anderen Tagen gibt es ${n === 1 ? "einen Termin" : `${n} Termine`}.` : " Bitte Ort oder Art der Feier anpassen."}
      </p>
      {n > 0 && (
        <button type="button" className="btn" style={{ marginTop: "1rem" }} onClick={() => s.change({ preset: "all", day: undefined })}>
          Alle Daten anzeigen ({n})
        </button>
      )}
    </>
  );
}
