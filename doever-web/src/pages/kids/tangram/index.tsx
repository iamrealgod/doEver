import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronRight,
  Download,
  FlipVertical2,
  Hand,
  Heart,
  Images,
  Lightbulb,
  Map,
  Palette,
  Redo2,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useArtworkAlbum } from "../useArtworkAlbum";
import { usePlaySound } from "../sound";
import {
  album,
  albumKey,
  aligned,
  available,
  clamp,
  completed,
  correct,
  empty,
  free,
  height,
  inks,
  levels,
  match,
  names,
  restore,
  saveKey,
  snap,
  vertices,
  width,
} from "./puzzle";
import { exportArt, Mini, Paper, Token } from "./Paper";
import type { Board, Piece, Point } from "./types";
import "./tangram.css";

type Drag = {
  pointer: number;
  piece: Piece;
  offset: Point;
  start: Point;
  origin: "board" | "tray" | "place";
  moved: boolean;
};
const replace = (board: Board, p: Piece) => [
  ...board.filter((x) => x.id !== p.id),
  p,
];

export default function Tangram() {
  const { play } = usePlaySound();
  const [state, updateState] = useState(restore);
  const { drafts, index, wins } = state;
  const level = levels[index],
    board = drafts[index],
    unit = level.unit;
  const [past, remember] = useState<Board[]>([]),
    [future, redo] = useState<Board[]>([]);
  const [selected, select] = useState<Piece>(),
    [floating, float] = useState<Piece>();
  const [hint, reveal] = useState(false),
    [report, say] = useState(""),
    [offline, setOffline] = useState(false);
  const [view, setView] = useState<"levels" | "album">("levels");
  const dialog = useRef<HTMLDialogElement>(null);
  const shelf = useArtworkAlbum(albumKey, album, 16);
  const svg = useRef<SVGSVGElement>(null),
    drag = useRef<Drag | null>(null);
  const won = useMemo(() => completed(board, level), [board, level]);
  const freestyle = index === free;
  const inserted = board.find((p) => p.id === selected?.id);
  const active = inserted ?? selected;
  const suggested = active && available(active, board, level)[0];
  const alignedCount = correct(board, level);
  const guidance = won
    ? "拼好啦！"
    : !active
      ? freestyle
        ? "选一块，拼出新故事"
        : "把拼板拖进画里"
      : !inserted
        ? "轻点画纸放下它"
        : !suggested
          ? "继续拼一块"
          : match(active, suggested) ||
              level.targets.some((t) => match(active, t))
            ? "拼对啦！"
            : level.mode === "彩色"
              ? "试试另一个位置"
              : available(active, board, level).some((t) => aligned(active, t))
                ? "移到合适的位置"
                : active.id === 6 && active.flip !== suggested.flip
                  ? "试试翻面"
                  : "试试转一转";
  function setState(next: typeof state) {
    updateState(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }
  useEffect(() => {
    if (!report) return;
    const timer = setTimeout(() => say(""), 2600);
    return () => clearTimeout(timer);
  }, [report]);

  function commit(
    next: Board,
    selectedPiece?: Piece,
    action: "edit" | "undo" | "redo" = "edit",
  ) {
    if (drag.current) return;
    remember(action === "undo" ? past.slice(1) : [board, ...past].slice(0, 64));
    redo(
      action === "undo"
        ? [board, ...future]
        : action === "redo"
          ? future.slice(1)
          : [],
    );
    const done = completed(next, level);
    setState({
      ...state,
      drafts: drafts.map((b, i) => (i === index ? next : b)),
      wins: done && !wins.includes(index) ? [...wins, index] : wins,
    });
    select(selectedPiece);
    say("");
    play(
      done ? "finish" : correct(next, level) > alignedCount ? "success" : "tap",
    );
  }
  function change(i: number) {
    if (drag.current) return;
    setState({ ...state, index: i });
    select(undefined);
    remember([]);
    redo([]);
    reveal(false);
    say("");
    dialog.current?.close();
    play("tap");
  }
  function open(panel: typeof view) {
    if (drag.current) return;
    setView(panel);
    shelf.setRemove(undefined);
    dialog.current?.showModal();
  }
  function pointer(e: PointerEvent): Point {
    const matrix = svg.current!.getScreenCTM();
    if (!matrix) return { x: -1, y: -1 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    return { x: pt.x, y: pt.y };
  }
  const inside = (p: Point) =>
    p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height;
  function begin(e: PointerEvent, origin: Drag["origin"], piece?: Piece) {
    if (e.button !== 0 || !e.isPrimary || drag.current || !piece) return;
    e.stopPropagation();
    const start = pointer(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    select(piece);
    drag.current = {
      pointer: e.pointerId,
      piece,
      origin,
      start,
      moved: false,
      offset:
        origin === "board"
          ? { x: piece.x - start.x, y: piece.y - start.y }
          : { x: 0, y: 0 },
    };
  }
  function preview(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const pos = pointer(e);
    d.moved ||= Math.hypot(pos.x - d.start.x, pos.y - d.start.y) > 5;
    if (!inside(pos)) return;
    return snap(
      { ...d.piece, x: pos.x + d.offset.x, y: pos.y + d.offset.y },
      board,
      level,
    );
  }
  function move(e: PointerEvent) {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    const next = preview(e);
    if (drag.current.moved) float(next);
  }
  function finish(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const next = e.type === "pointerup" ? preview(e) : undefined;
    drag.current = null;
    float(undefined);
    if (next && (d.moved || d.origin === "place")) {
      commit(replace(board, next), next);
    } else if (
      e.type === "pointerup" &&
      !d.moved &&
      d.origin === "tray" &&
      inserted?.id === d.piece.id
    ) {
      select(inserted);
    }
  }
  function turn(flip = false) {
    if (!active || drag.current) return;
    const rotated = flip
      ? { ...active, turn: (8 - active.turn) % 8, flip: !active.flip }
      : { ...active, turn: (active.turn + 1) % 8 };
    if (!inserted) {
      select(rotated);
      play("tap");
      return;
    }
    const piece = clamp(rotated, unit);
    const target = available(piece, board, level).find(
      (t) =>
        aligned(t, piece) &&
        Math.hypot(t.x - piece.x, t.y - piece.y) < unit * 0.6,
    );
    const result = target ? { ...target, id: piece.id } : piece;
    commit(replace(board, result), result);
  }
  function key(e: KeyboardEvent) {
    if (!active || drag.current) return;
    const offsets: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    if (e.key in offsets) {
      e.preventDefault();
      const [dx, dy] = offsets[e.key],
        step = e.shiftKey ? 1 : 16;
      const p = clamp(
        { ...active, x: active.x + dx * step, y: active.y + dy * step },
        unit,
      );
      commit(replace(board, p), p);
    } else if (e.key === "Enter") {
      const p = snap(active, board, level);
      commit(replace(board, p), p);
    } else if (e.key.toLowerCase() === "r") turn();
    else if (e.key.toLowerCase() === "f") turn(true);
  }
  function guide() {
    reveal(!hint);
    play("hint");
    if (!hint && !active) {
      const first = level.targets.find((t) => !board.some((p) => match(p, t)));
      if (first)
        select(board.find((p) => p.id === first.id) ?? empty(first.id));
    }
  }
  const display = floating ? replace(board, floating) : board;
  const controls = {
    onPointerMove: move,
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
  };
  return (
    <main className="tg">
      <div className="tg-heading">
        <button onClick={() => open("levels")} aria-label="图案挑战">
          <Map />
          <span>{freestyle ? "图案挑战" : index + 1 + " · " + level.name}</span>
          <ChevronRight />
        </button>
        <button
          className="tg-free"
          aria-pressed={freestyle}
          onClick={() => change(freestyle ? 0 : free)}
        >
          <Palette />
          {freestyle ? "回挑战" : "自由拼画"}
        </button>
        <div className="tg-spacer" />
        <button
          title="收藏"
          aria-label="收藏"
          disabled={!board.length}
          onClick={async () =>
            say(
              (await shelf.add(
                { board, unit },
                (a, b) => JSON.stringify(a) === JSON.stringify(b),
              )) || "收藏好啦",
            )
          }
        >
          <Heart />
        </button>
        <button
          title="作品集"
          aria-label="作品集"
          onClick={() => open("album")}
        >
          <Images />
        </button>
        <button
          title="下载 PNG"
          aria-label="下载 PNG"
          disabled={!board.length}
          onClick={() => exportArt({ board, unit }, say)}
        >
          <Download />
        </button>
      </div>
      <section className="tg-desk">
        <div className="tg-frame">
          <svg
            className="tg-paper"
            ref={svg}
            viewBox={"0 0 " + width + " " + height}
            tabIndex={0}
            role="application"
            aria-label="七巧板画纸"
            onKeyDown={key}
            onPointerDown={(e) => begin(e, "place", active)}
            {...controls}
            onContextMenu={(e) => e.preventDefault()}
          >
            <g className="tg-shadow" pointerEvents="none">
              {level.targets.map((t) => {
                const lit = hint && suggested?.id === t.id;
                const show = level.mode !== "剪影" || hint;
                return (
                  <polygon
                    key={t.id}
                    data-target={t.id}
                    points={vertices(t, unit)}
                    fill={lit || level.mode === "彩色" ? inks[t.id] : "#457696"}
                    fillOpacity={lit ? 0.65 : level.mode === "剪影" ? 1 : 0.32}
                    stroke={lit ? "#183b51" : show ? "#fffef5" : "#457696"}
                    strokeDasharray={lit ? "9 6" : undefined}
                    strokeWidth={lit ? 4 : show ? 3 : 1}
                  />
                );
              })}
            </g>
            {display.map((p) => (
              <g
                key={p.id}
                data-piece={p.id}
                className={p === floating ? "tg-lift" : undefined}
                onPointerDown={(e) => begin(e, "board", p)}
              >
                <Paper
                  piece={p}
                  unit={unit}
                  active={!won && active?.id === p.id}
                />
              </g>
            ))}
            {!board.length && !active && !freestyle && (
              <g
                transform={
                  "translate(" +
                  level.targets[0].x +
                  " " +
                  level.targets[0].y +
                  ")"
                }
                pointerEvents="none"
              >
                <Hand
                  className="tg-teach"
                  width={42}
                  height={42}
                  fill="white"
                  strokeWidth={2.4}
                />
              </g>
            )}
          </svg>
        </div>
        <div className="tg-tray" aria-label="七块拼板">
          {names.map((name, id) => {
            const existing = board.find((p) => p.id === id),
              p = active?.id === id ? active : (existing ?? empty(id));
            return (
              <button
                key={name}
                aria-label={name}
                title={name}
                aria-pressed={active?.id === id}
                data-used={!!existing}
                onPointerDown={(e) => begin(e, "tray", p)}
                {...controls}
                onClick={(e) => {
                  if (e.detail === 0 && !drag.current) {
                    select(p);
                    svg.current?.focus();
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <Token piece={p} />
                {existing && <Check size={16} strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </section>
      <div className="tg-note" role="status">
        {won && <Sparkles />}
        {report || (offline ? "请下载保存作品" : guidance)}
        {!freestyle && <b>{won ? 7 : alignedCount} / 7</b>}
        {won && (
          <button className="tg-next" onClick={() => change(index + 1)}>
            {index + 1 === free ? "自由拼画" : "下一幅"}
            <ChevronRight />
          </button>
        )}
      </div>
      <div className="tg-controls">
        <button
          aria-label="转一转"
          title="转 45°"
          disabled={!active}
          onClick={() => turn()}
        >
          <RotateCw />
          <span>转一转</span>
        </button>
        <button
          aria-label="翻面"
          title="翻面"
          disabled={!active}
          onClick={() => turn(true)}
        >
          <FlipVertical2 />
          <span>翻面</span>
        </button>
        {!freestyle && (
          <button
            aria-label="提示"
            title="提示"
            aria-pressed={hint}
            onClick={guide}
          >
            <Lightbulb />
            <span>提示</span>
          </button>
        )}
        <button
          aria-label="收回拼板"
          title="收回拼板"
          disabled={!inserted}
          onClick={() => commit(board.filter((x) => x !== inserted))}
        >
          <ArrowDownToLine />
        </button>
        <button
          aria-label="撤销"
          title="撤销"
          disabled={!past.length}
          onClick={() => commit(past[0], undefined, "undo")}
        >
          <Undo2 />
        </button>
        <button
          aria-label="重做"
          title="重做"
          disabled={!future.length}
          onClick={() => commit(future[0], undefined, "redo")}
        >
          <Redo2 />
        </button>
        <button
          aria-label="重新拼"
          title="重新拼"
          disabled={!board.length}
          onClick={() => commit([])}
        >
          <RotateCcw />
        </button>
      </div>
      <dialog
        className="tg-dialog"
        ref={dialog}
        aria-label={view === "levels" ? "图案挑战" : "作品集"}
      >
        <header>
          <h2>{view === "levels" ? "图案挑战" : "作品集"}</h2>
          <button aria-label="关闭" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </header>
        <div className="tg-gallery">
          {view === "levels"
            ? levels.slice(0, free).map((l, i) => (
                <button
                  key={l.name}
                  onClick={() => change(i)}
                  aria-current={i === index}
                >
                  <Mini board={l.targets} unit={l.unit} />
                  {l.name}
                  <small>
                    {l.mode}
                    {wins.includes(i) && <Check size={18} />}
                  </small>
                </button>
              ))
            : shelf.items.map((s, i) => (
                <div key={i}>
                  <button
                    aria-label={"打开作品 " + (i + 1)}
                    onClick={() => {
                      const next = s.board.map((p) =>
                        clamp(
                          {
                            ...p,
                            x:
                              width / 2 +
                              ((p.x - width / 2) * levels[free].unit) / s.unit,
                            y:
                              height / 2 +
                              ((p.y - height / 2) * levels[free].unit) / s.unit,
                          },
                          levels[free].unit,
                        ),
                      );
                      change(free);
                      setState({
                        ...state,
                        index: free,
                        drafts: drafts.map((b, i) => (i === free ? next : b)),
                      });
                      remember([drafts[free]]);
                    }}
                  >
                    <Mini {...s} />
                    接着拼
                  </button>
                  <button
                    title="删除"
                    aria-label={"删除作品 " + (i + 1)}
                    onClick={async () => {
                      if (shelf.remove === i) {
                        const error = await shelf.erase(i);
                        if (error) say(error);
                      } else shelf.setRemove(i);
                    }}
                  >
                    {shelf.remove === i ? "确定删除" : <Trash2 size={18} />}
                  </button>
                </div>
              ))}
        </div>
        {view === "album" && !shelf.items.length && <p>还没有收藏的拼画</p>}
      </dialog>
    </main>
  );
}
