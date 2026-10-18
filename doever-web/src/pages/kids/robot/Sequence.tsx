import {
  ArrowBigDown,
  ArrowBigLeft,
  ArrowBigRight,
  ArrowBigUp,
  Hand,
} from "lucide-react";
import { useRef, useState, type PointerEvent } from "react";
import type { Direction } from "./types";
import { limit, names } from "./engine";

const arrows = {
  up: ArrowBigUp,
  right: ArrowBigRight,
  down: ArrowBigDown,
  left: ArrowBigLeft,
};
const palette: Direction[] = ["left", "up", "down", "right"];

type Props = {
  moves: Direction[];
  focus: number;
  cue?: Direction;
  blocked: boolean;
  locked: boolean;
  edit: (moves: Direction[]) => void;
};

export function Sequence({ moves, focus, cue, blocked, locked, edit }: Props) {
  const tray = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const hold = useRef<{
    id: number;
    x: number;
    y: number;
    from: number;
    move: Direction;
    active: boolean;
  } | null>(null);
  const suppress = useRef(false);
  const [drag, setDrag] = useState<{ move: Direction; to: number }>();
  function dropIndex(x: number, y: number) {
    const grid = tray.current!;
    const box = grid.getBoundingClientRect();
    if (
      x < box.left - 10 ||
      x > box.right + 10 ||
      y < box.top - 10 ||
      y > box.bottom + 10
    )
      return -1;
    let best = -1,
      distance = Infinity;
    Array.from(grid.children).forEach((cell, i) => {
      const r = cell.getBoundingClientRect();
      const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2);
      if (d < distance) {
        best = i;
        distance = d;
      }
    });
    return Math.min(best, moves.length, limit - 1);
  }
  function cancel(e: PointerEvent) {
    if (hold.current?.id !== e.pointerId) return;
    hold.current = null;
    setDrag(undefined);
  }
  function handlers(move: Direction, from = -1) {
    return {
      onPointerDown(e: PointerEvent<HTMLButtonElement>) {
        if (hold.current || !e.isPrimary || e.button !== 0 || locked) return;
        suppress.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        hold.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          from,
          move,
          active: false,
        };
      },
      onPointerMove(e: PointerEvent<HTMLButtonElement>) {
        const item = hold.current;
        if (!item || item.id !== e.pointerId) return;
        if (
          !item.active &&
          Math.hypot(e.clientX - item.x, e.clientY - item.y) < 10
        )
          return;
        item.active = true;
        suppress.current = true;
        const to = dropIndex(e.clientX, e.clientY);
        if (!drag || drag.to !== to) setDrag({ move, to });
        ghost.current!.style.transform =
          "translate(" + (e.clientX - 26) + "px," + (e.clientY - 64) + "px)";
      },
      onPointerUp(e: PointerEvent<HTMLButtonElement>) {
        const item = hold.current;
        if (!item || item.id !== e.pointerId) return;
        cancel(e);
        if (!item.active || locked) return;
        const to = dropIndex(e.clientX, e.clientY);
        if (
          to < 0 ||
          to === item.from ||
          (moves[item.from] !== item.move && item.from >= 0)
        )
          return;
        const next = moves.slice();
        if (item.from >= 0) next.splice(item.from, 1);
        next.splice(to, 0, item.move);
        edit(next);
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
      onClick(e: React.MouseEvent<HTMLButtonElement>) {
        if (e.detail && (suppress.current || hold.current)) return;
        edit(from < 0 ? [...moves, move] : moves.filter((_, i) => i !== from));
      },
    };
  }
  const Ghost = drag && arrows[drag.move];
  return (
    <>
      <div className="rc-arrows">
        {palette.map((move) => {
          const Icon = arrows[move];
          return (
            <button
              key={move}
              className={"rc-key rc-" + move}
              disabled={locked || moves.length >= limit}
              aria-label={names[move]}
              title={names[move]}
              {...handlers(move)}
            >
              <Icon strokeWidth={2.7} size={42} fill="currentColor" />
              {cue === move && !drag && (
                <Hand
                  aria-hidden
                  className="rc-point"
                  size={35}
                  fill="#fff"
                  strokeWidth={2.5}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="rc-tray" ref={tray}>
        {Array.from({ length: limit }, (_, i) => {
          const move = moves[i],
            Icon = arrows[move];
          const cls =
            (drag?.to === i ? " rc-drop" : "") +
            (focus === i ? (blocked ? " rc-stop" : " rc-current") : "");
          return move ? (
            <button
              key={i}
              aria-label={"移除第" + (i + 1) + "步" + names[move]}
              title={"移除第" + (i + 1) + "步"}
              disabled={locked}
              className={"rc-key rc-" + move + cls}
              {...handlers(move, i)}
            >
              <Icon size={28} fill="currentColor" />
            </button>
          ) : (
            <div key={i} aria-hidden className={"rc-slot" + cls}>
              {i === moves.length ? "+" : i + 1}
            </div>
          );
        })}
      </div>
      <div
        className={"rc-ghost rc-key rc-" + drag?.move}
        ref={ghost}
        aria-hidden
      >
        {Ghost && <Ghost size={32} fill="currentColor" />}
      </div>
    </>
  );
}
