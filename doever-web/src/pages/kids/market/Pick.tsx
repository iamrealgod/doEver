import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";

type Props = {
  label: string;
  cue?: boolean;
  disabled?: boolean;
  onPick: () => void;
  children: ReactNode;
};

export function Pick({ label, cue, disabled, onPick, children }: Props) {
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    ghost?: HTMLElement;
  }>();
  function stop() {
    drag.current?.ghost?.remove();
    drag.current = undefined;
  }
  useEffect(() => stop, []);
  function start(e: PointerEvent<HTMLButtonElement>) {
    if (e.button || drag.current || !e.isPrimary) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return;
      const ghost = document.createElement("div");
      ghost.className = "mm-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.append(e.currentTarget.firstElementChild!.cloneNode(true));
      e.currentTarget.closest(".mm-store")?.append(ghost);
      d.ghost = ghost;
    }
    d.ghost.style.transform =
      "translate(" + e.clientX + "px," + e.clientY + "px)";
  }
  function end(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const accept =
      e.type === "pointerup" &&
      (!d.ghost ||
        document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest("[data-mm-drop]"));
    stop();
    if (accept) onPick();
  }
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cue ? "mm-pick mm-cue" : "mm-pick"}
      disabled={disabled}
      onPointerDown={start}
      onPointerMove={move}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onPointerUp={end}
      onClick={(e) => {
        if (e.detail === 0) onPick();
      }}
    >
      {children}
    </button>
  );
}
