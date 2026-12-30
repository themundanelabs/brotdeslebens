import { useId, useMemo, useRef, useState } from "react";
import { Icon } from "../icons";
import { cantonName, keyOf, suggest, type Target } from "../lib/search";

interface Props {
  index: Target[];
  /** Number of events per target for the other filters that are set. */
  counts: Map<string, number>;
  /** What is selected now, shown in the box. */
  selected: string | null;
  onPick: (t: Target) => void;
  onClear: () => void;
  /** Offers a search in the text of the events. */
  text?: { count: (query: string) => number; onPick: (query: string) => void };
}

const events = (n: number) => (n === 0 ? "keine Termine" : n === 1 ? "1 Termin" : `${n} Termine`);

/** One box for canton, municipality, village and church. Typing mistakes are allowed; the visitor always picks from the list. */
export function PlaceSearch({ index, counts, selected, onPick, onClear, text }: Props) {
  const [query, setQuery] = useState<string | null>(null); // null = not being edited
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const open = query !== null;
  const typed = (query ?? "").trim();
  const cantons = useMemo(() => index.filter((t) => t.kind === "canton").sort((a, b) => (counts.get(keyOf(b)) ?? 0) - (counts.get(keyOf(a)) ?? 0)), [index, counts]);
  const hits = useMemo(() => (typed ? suggest(index, typed, counts) : cantons), [index, typed, counts, cantons]);
  const inText = open && text && typed.length >= 3 ? text.count(typed) : 0;
  const rows = hits.length + (inText ? 1 : 0);

  const close = () => {
    setQuery(null);
    input.current?.blur();
  };
  const choose = (i: number) => {
    if (i < hits.length) onPick(hits[i]);
    else if (inText) text!.onPick(typed);
    else return;
    close();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (rows) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : rows - 1)) % rows);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (typed) choose(active);
    } else if (e.key === "Escape") close();
  };

  return (
    <div className={`search place-search${selected && !open ? " set" : ""}`}>
      <span className="lead">
        <Icon name="search" size={16} />
      </span>
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && rows ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        aria-label="Kanton, Gemeinde oder Kirche suchen"
        placeholder="Kanton, Gemeinde oder Kirche"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        value={query ?? selected ?? ""}
        onFocus={() => {
          setQuery("");
          setActive(0);
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onBlur={() => setQuery(null)}
        onKeyDown={onKeyDown}
      />
      {(selected || typed) && (
        <button
          type="button"
          className="clear"
          aria-label="Suche leeren"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (typed) setQuery("");
            else {
              onClear();
              close();
            }
          }}
        >
          <Icon name="x" size={16} />
        </button>
      )}
      {open && (
        <div className="suggest" onMouseDown={(e) => e.preventDefault()}>
          {!typed && <p className="hint">Einfach lostippen, Tippfehler sind kein Problem. Oder einen Kanton wählen:</p>}
          {typed && hits.length === 0 && (
            <p className="hint">
              Kein Ort gefunden für «{typed}». Termine gibt es zurzeit aus: {cantons.map((c) => cantonName(c.value)).join(", ")}.
            </p>
          )}
          <ul role="listbox" id={`${id}-list`} aria-label="Vorschläge">
            {hits.map((t, i) => (
              <li key={keyOf(t)} id={`${id}-${i}`} role="option" aria-selected={i === active} className={i === active ? "on" : ""} onMouseMove={() => setActive(i)} onClick={() => choose(i)}>
                <Icon name={t.kind === "church" ? "church" : t.kind === "category" ? "calendar" : "pin"} size={16} />
                <span className="what">
                  <span className="nm">{t.label}</span>
                  <span className="sb">{t.sub}</span>
                </span>
                <span className="ct">{events(counts.get(keyOf(t)) ?? 0)}</span>
              </li>
            ))}
            {inText > 0 && (
              <li id={`${id}-${hits.length}`} role="option" aria-selected={active === hits.length} className={active === hits.length ? "on" : ""} onMouseMove={() => setActive(hits.length)} onClick={() => choose(hits.length)}>
                <Icon name="search" size={16} />
                <span className="what">
                  <span className="nm">«{typed}» im Text der Termine</span>
                  <span className="sb">Zum Beispiel ein Name oder ein Thema</span>
                </span>
                <span className="ct">{events(inText)}</span>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
