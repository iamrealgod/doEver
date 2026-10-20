import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { Hand } from "lucide-react";
import {
  inkStroke,
  maxPoints,
  maxStrokes,
  reaches,
  render,
  trailStroke,
  trails,
} from "./drawing";
import type { Drawing, Point, Stroke } from "./types";

function position(e: globalThis.PointerEvent, box: DOMRect): Point {
  const locate = (n: number) =>
    Math.max(-1024, Math.min(1024, Math.round((1024 * n) / box.width) - 512));
  return [
    locate(e.clientX - box.left),
    locate(e.clientY - box.top),
    e.pointerType === "pen" && e.pressure
      ? Math.round(5 + e.pressure * 11)
      : 10,
  ];
}

type Active = {
  id: number;
  stroke: Stroke;
  left: number;
  previous: Point;
  drawing: Drawing;
  rendered: number;
};

export function Wheel({
  drawing,
  ink,
  width,
  guides,
  spinning,
  example,
  onCommit,
  onLimit,
  stop,
  onStep,
}: {
  drawing: Drawing;
  ink: string;
  width: number;
  guides: boolean;
  spinning: boolean;
  example: boolean;
  onCommit: (drawing: Drawing) => void;
  onLimit: () => void;
  stop: () => void;
  onStep: (complete: boolean) => void;
}) {
  const board = useRef<HTMLCanvasElement>(null);
  const active = useRef<Active | null>(null);
  const frame = useRef(0);
  const painted = useRef<Drawing>();
  const trail = drawing.trail === undefined ? undefined : trails[drawing.trail];
  const star = trail?.stars[drawing.strokes.length];
  const next = trail?.stars[drawing.strokes.length + 1];

  useLayoutEffect(() => {
    const canvas = board.current!;
    const resize = () => {
      const side = Math.min(
        2048,
        Math.round(
          canvas.clientWidth * Math.min(3, window.devicePixelRatio || 1),
        ),
      );
      if (!side) return;
      if (canvas.width !== side) canvas.width = canvas.height = side;
      else if (painted.current === drawing) return;
      render(canvas, drawing);
      painted.current = drawing;
      if (active.current && !trail) {
        active.current.rendered = 0;
        flush();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (active.current && active.current.drawing !== drawing)
      active.current = null;
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
      if (!trail) active.current = null;
    };
  }, [drawing, trail]);

  function flush() {
    frame.current = 0;
    const a = active.current;
    if (!a || a.rendered >= a.stroke.points.length) return;
    inkStroke(
      board.current!.getContext("2d")!,
      a.drawing,
      a.stroke,
      a.rendered,
    );
    a.rendered = a.stroke.points.length;
  }

  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0 || active.current) return;
    if (spinning) {
      stop();
      return;
    }
    const left =
      maxPoints - drawing.strokes.reduce((n, s) => n + s.points.length, 0);
    if (!left || drawing.strokes.length >= maxStrokes) {
      onLimit();
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    active.current = {
      id: e.pointerId,
      left,
      stroke: { ink, width, points: [] },
      drawing,
      previous: position(
        e.nativeEvent,
        e.currentTarget.getBoundingClientRect(),
      ),
      rendered: 0,
    };
    move(e);
  }

  function move(e: PointerEvent<HTMLCanvasElement>) {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const events = e.nativeEvent.getCoalescedEvents?.();
    for (const ev of events?.length ? events : [e.nativeEvent]) {
      const point = position(ev, box);
      if (a.drawing.trail !== undefined) {
        const stars = trails[a.drawing.trail].stars;
        const current = stars[a.drawing.strokes.length];
        if (
          reaches(
            a.previous,
            point,
            current,
            Math.min(68, Math.max(35, (24 * 1024) / box.width)),
          )
        ) {
          const strokes = [
            ...a.drawing.strokes,
            trailStroke(a.drawing, a.stroke.ink, a.stroke.width),
          ];
          const done = strokes.length === stars.length;
          a.drawing = {
            ...a.drawing,
            strokes,
            trail: done ? undefined : a.drawing.trail,
          };
          if (done) active.current = null;
          onCommit(a.drawing);
          onStep(done);
          if (done) return;
        }
      } else {
        const points = a.stroke.points;
        if (
          points.length &&
          point[0] === a.previous[0] &&
          point[1] === a.previous[1]
        )
          continue;
        if (points.length >= a.left) {
          onLimit();
          return;
        }
        points.push(point);
        if (!frame.current) frame.current = requestAnimationFrame(flush);
      }
      a.previous = point;
    }
  }

  function finish(e: PointerEvent<HTMLCanvasElement>) {
    if (e.type === "pointerup") move(e);
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    if (a.stroke.points.length) {
      cancelAnimationFrame(frame.current);
      flush();
      const next = { ...drawing, strokes: [...drawing.strokes, a.stroke] };
      painted.current = next;
      onCommit(next);
    }
    active.current = null;
  }

  const spokes =
    drawing.mode === "mirror"
      ? 1
      : drawing.mode === "rotate"
        ? drawing.count
        : 2 * drawing.count;
  return (
    <div className="magic-wheel" data-spinning={spinning}>
      <div className="magic-paper">
        {!spinning && guides && (
          <svg
            aria-hidden
            viewBox="-512 -512 1024 1024"
            className="magic-axes"
            fill="none"
          >
            <circle r="348" />
            <circle r="174" />
            {Array.from({ length: spokes }, (_, i) => (
              <path
                key={i}
                transform={"rotate(" + (i * 360) / spokes + ")"}
                d={spokes === 1 ? "M0 -512V512" : "M0 -512V0"}
              />
            ))}
          </svg>
        )}
        <canvas
          ref={board}
          aria-label="对称画纸"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
          onContextMenu={(e) => e.preventDefault()}
        />
        {star && trail && (
          <svg
            aria-hidden
            viewBox="-512 -512 1024 1024"
            className="magic-target"
          >
            <polyline
              points={trail.stars
                .slice(Math.max(0, drawing.strokes.length - 1))
                .join(" ")}
              fill="none"
              stroke="#fff9ce"
              strokeWidth="4"
              strokeDasharray="12 10"
            />
            {trail.stars.map(
              ([x, y], i) =>
                i > drawing.strokes.length && (
                  <circle key={i} cx={x} cy={y} r="12" fill="#fffbe6" />
                ),
            )}
            {next && (
              <circle r="14" fill="white" className="magic-runner">
                <animateMotion
                  dur="1.65s"
                  repeatCount="indefinite"
                  path={"M" + star + "L" + next}
                />
              </circle>
            )}
            <g transform={"translate(" + star + ")"}>
              <circle
                r="51"
                stroke="#ffe870"
                strokeWidth="6"
                fill="#123043"
                className="magic-beat"
              />
              <path
                d="M0 -43 12 -13 43 0 12 13 0 43 -12 13 -43 0 -12 -13Z"
                fill="#ffe870"
              />
            </g>
          </svg>
        )}
        {example && !spinning && (
          <Hand
            className="magic-hand"
            size={36}
            fill="white"
            stroke="#14314c"
          />
        )}
      </div>
    </div>
  );
}

export function Preview({ drawing }: { drawing: Drawing }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => render(ref.current!, drawing), [drawing]);
  return <canvas aria-hidden ref={ref} width={232} height={232} />;
}
