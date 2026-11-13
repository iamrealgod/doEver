import { Fragment, useRef, useState, type PointerEvent } from "react";
import { Drum, Hand, Music2 } from "lucide-react";
import { names, notes, paint } from "./score";

type Props = {
  bar: number[];
  target?: number[];
  cursor: number;
  save: (bar: number[]) => void;
  listen: (mask: number) => void;
};
export function Grid({ bar, target, cursor, save, listen }: Props) {
  const stroke = useRef<{
    id: number;
    last: number;
    adding: boolean;
    draft: number[];
  } | null>(null);
  const [draft, setDraft] = useState<number[]>();
  const active = draft ?? bar;
  function move(e: PointerEvent<HTMLDivElement>, index?: number) {
    const s = stroke.current;
    if (!s || e.pointerId !== s.id) return;
    if (index === undefined) {
      const b = e.currentTarget.getBoundingClientRect();
      const col = Math.floor(((e.clientX - b.left) * 8) / b.width),
        row = Math.floor(((e.clientY - b.top) * 8) / b.height);
      if (col < 0 || col > 7 || row < 0 || row > 7) {
        s.last = -1;
        return;
      }
      index = row * 8 + col;
    }
    if (index === s.last) return;
    s.draft = paint(s.draft, s.last === -1 ? index : s.last, index, s.adding);
    setDraft(s.draft);
    if (
      s.adding &&
      (s.last < 0 || Math.floor(s.last / 8) !== Math.floor(index / 8))
    )
      listen(1 << Math.floor(index / 8));
    s.last = index;
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    stroke.current = null;
    setDraft(undefined);
    if (e.type !== "pointercancel") save(s.draft);
  }
  return (
    <div className="score">
      <div className="score-keys">
        {names.map((name, row) => (
          <button
            key={name}
            className={"lane-" + row}
            title={name}
            aria-label={"试听" + name}
            onClick={() => listen(1 << row)}
          >
            {notes[row] ?? (row === 6 ? <Hand /> : <Drum />)}
          </button>
        ))}
      </div>
      <div
        className="score-cells"
        onPointerDown={(e) => {
          const button = (e.target as HTMLElement).closest<HTMLButtonElement>(
            "button[data-i]",
          );
          if (!button || !e.isPrimary || e.button !== 0 || stroke.current)
            return;
          const index = Number(button.dataset.i);
          e.currentTarget.setPointerCapture(e.pointerId);
          stroke.current = {
            id: e.pointerId,
            adding: button.getAttribute("aria-pressed") !== "true",
            draft: bar,
            last: -1,
          };
          move(e, index);
        }}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
        onContextMenu={(e) => e.preventDefault()}
      >
        {names.map((name, row) => (
          <Fragment key={row}>
            {active.map((mask, col) => {
              const on = !!(mask & (1 << row)),
                hint = target && !!(target[col] & (1 << row));
              return (
                <button
                  key={col}
                  className={
                    "lane-" +
                    row +
                    (cursor === col ? " beat" : "") +
                    (hint ? " outline" : "") +
                    (target && on && !hint ? " extra" : "")
                  }
                  aria-label={"第" + (col + 1) + "格" + name}
                  aria-pressed={on}
                  data-i={row * 8 + col}
                  onClick={(e) => {
                    if (e.detail !== 0) return;
                    const b = bar.slice();
                    b[col] ^= 1 << row;
                    save(b);
                    if (!on) listen(1 << row);
                  }}
                >
                  {on ? (
                    row === 6 ? (
                      <Hand />
                    ) : row === 7 ? (
                      <Drum />
                    ) : (
                      <i />
                    )
                  ) : hint ? (
                    <Music2 />
                  ) : null}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
