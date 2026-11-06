import { useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Droplets,
  Eraser,
  Flower2,
  Hand,
  Lightbulb,
  Map,
  Pencil,
  RefreshCw,
  RotateCw,
  Shuffle,
  Undo2,
  Wrench,
  X,
} from "lucide-react";
import { usePlaySound } from "../sound";
import { Piece, Clover } from "./Pieces";
import type { Progress } from "./types";
import {
  cloud,
  columns,
  directions,
  erase,
  extend,
  flow,
  flower,
  fresh,
  isProgress,
  levels,
  mix,
  movable,
  rotate,
  rows,
  studio,
} from "./engine";
import "./pipes.css";

const key = "doever.kids.pipes.v1";
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isProgress(data)) return data as Progress;
  } catch {
    /* Play without storage. */
  }
  return fresh();
}
function label(mask: number, i: number) {
  const pos =
    "第" + (1 + Math.floor(i / columns)) + "行第" + (1 + (i % columns)) + "列";
  if (!mask) return pos + " 草地";
  if (i === cloud) return pos + " 云朵水源";
  if (flower(mask)) return pos + " 花盆";
  return (
    pos +
    " 管口" +
    directions.map((d, j) => (mask & d ? "上右下左"[j] : "")).join("")
  );
}
function point(e: PointerEvent<HTMLDivElement>) {
  const box = e.currentTarget.getBoundingClientRect();
  const x = Math.floor(((e.clientX - box.left) * columns) / box.width),
    y = Math.floor(((e.clientY - box.top) * rows) / box.height);
  return x >= 0 && x < columns && y >= 0 && y < rows ? x + y * columns : -1;
}
export default function Pipes() {
  const { play } = usePlaySound();
  const [progress, setGame] = useState(load);
  const [saveError, setSaveError] = useState(false);
  const [history, setHistory] = useState<number[][]>([]);
  const [hint, setHint] = useState(false);
  const [rubber, setRubber] = useState(false);
  const [anchor, setAnchor] = useState(cloud + 1);
  const [preview, setPreview] = useState<number[]>();
  const drag = useRef<{ id: number; at: number; draft: number[] } | null>(null);
  const chooser = useRef<HTMLDialogElement>(null);
  const { stage, boards, design, cleared } = progress;
  const custom = stage === studio,
    editing = custom && progress.editing;
  const answer = custom ? design : levels[stage].solution;
  const current = boards[stage],
    board = preview ?? current;
  const net = flow(board);
  const done = !editing && net.complete;
  const guide = net.complete
    ? -1
    : (flow(answer).connected.find((i) => answer[i] !== board[i]) ?? -1);

  function setProgress(next: Progress) {
    setGame(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }

  function resetTools() {
    setHint(false);
    setHistory([]);
    setRubber(false);
    setAnchor(cloud + 1);
    drag.current = null;
    setPreview(undefined);
  }
  function changeLevel(next: number) {
    resetTools();
    setProgress({ ...progress, stage: next });
    chooser.current?.close();
    play("tap");
  }
  function update(next: number[], undo = false) {
    if (drag.current || next.every((m, i) => m === current[i])) return;
    const state = flow(next);
    const wins = !editing && state.complete;
    setProgress({
      ...progress,
      boards: boards.map((b, i) => (i === stage ? next : b)),
      design: editing ? next : design,
      cleared:
        !custom && wins && !cleared.includes(stage)
          ? [...cleared, stage]
          : cleared,
    });
    setHistory(undo ? history.slice(1) : [current, ...history].slice(0, 64));
    if (!next[anchor] || undo) setAnchor(cloud + 1);
    if (wins) setHint(false);
    play(wins ? "finish" : state.watered > net.watered ? "success" : "step");
  }
  function buildMode(on: boolean) {
    resetTools();
    setProgress({
      ...progress,
      editing: on,
      boards: boards.map((b, i) =>
        i === studio ? (on ? design : mix(design)) : b,
      ),
    });
    play("tap");
  }
  function tap(i: number) {
    if (drag.current) return;
    if (editing) {
      if (rubber) update(erase(current, i));
      else if (board[i]) setAnchor(i === cloud ? cloud + 1 : i);
      else {
        const path = extend(board, anchor, i);
        if (path) {
          update(path);
          setAnchor(i);
        }
      }
    } else if (movable(board[i])) {
      const next = board.slice();
      next[i] = rotate(board[i]);
      update(next);
    }
  }
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!editing || drag.current || !e.isPrimary || e.button !== 0) return;
    const i = point(e);
    if (i < 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = board[i] ? i : anchor;
    const draft = rubber ? erase(board, i) : extend(board, from, i);
    if (!draft) return;
    drag.current = { id: e.pointerId, at: i, draft };
    setPreview(draft);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const stroke = drag.current;
    if (!stroke || stroke.id !== e.pointerId) return;
    const i = point(e);
    if (i < 0 || stroke.at === i) return;
    const next = rubber
      ? erase(stroke.draft, i)
      : extend(stroke.draft, stroke.at, i);
    if (!next) return;
    stroke.draft = next;
    stroke.at = i;
    setPreview(next);
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const stroke = drag.current;
    if (!stroke || stroke.id !== e.pointerId) return;
    if (e.type === "pointerup") move(e);
    drag.current = null;
    setPreview(undefined);
    if (e.type === "pointerup") {
      update(stroke.draft);
      if (!rubber) setAnchor(stroke.at === cloud ? cloud + 1 : stroke.at);
    }
  }
  function arrow(e: KeyboardEvent<HTMLButtonElement>, at: number) {
    const step = (
      {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -columns,
        ArrowDown: columns,
      } as Record<string, number>
    )[e.key];
    if (!step) return;
    e.preventDefault();
    const list = e.currentTarget.parentElement!.children;
    for (let i = at + step; i >= 0 && i < board.length; i += step) {
      if (
        Math.abs(step) === 1 &&
        Math.floor(at / columns) !== Math.floor(i / columns)
      )
        break;
      if (editing || movable(board[i])) {
        (list[i] as HTMLButtonElement).focus();
        break;
      }
    }
  }

  const guideText = editing
    ? rubber
      ? "一起修剪水路吧"
      : !net.count
        ? "再画一条支路，留个花盆吧"
        : "从水路往外画，尽头会开花"
    : done
      ? "花朵都喝饱啦！"
      : hint
        ? "沿着黄圈转一转"
        : stage === 0
          ? "转动水管，给花浇水吧！"
          : net.watered === net.count
            ? "花开啦，再接好漏水的管子"
            : "水滴旁边的管子接上了吗？";
  return (
    <main className="wp-garden">
      <nav aria-label="花园选择">
        <button
          onClick={() => chooser.current?.showModal()}
          aria-label="选择花园"
        >
          <Map />
          {custom ? "我的花园" : stage + 1 + " · " + levels[stage].name}
          <ChevronRight size={18} />
        </button>
        <strong
          aria-label={"开花 " + net.watered + " 朵，共 " + net.count + " 朵"}
        >
          <Flower2 />
          {net.watered} / {net.count}
        </strong>
        <button
          onClick={() =>
            custom
              ? changeLevel(
                  Math.max(
                    0,
                    levels.findIndex((_, i) => !cleared.includes(i)),
                  ),
                )
              : changeLevel(studio)
          }
        >
          <Wrench />
          {custom ? "去闯关" : "造花园"}
        </button>
      </nav>
      <section className="wp-plot" aria-label={editing ? "画水路" : "水管花园"}>
        <div
          className="wp-grid"
          data-edit={editing}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
        >
          {board.map((mask, i) => {
            const can = editing || movable(mask);
            const highlighted =
              (hint || stage === 0) && guide === i && !editing;
            return (
              <button
                key={i}
                aria-label={label(mask, i)}
                tabIndex={can ? 0 : -1}
                aria-disabled={!can}
                className={mask ? "wp-soil" : ""}
                data-hint={highlighted}
                data-anchor={editing && !rubber && anchor === i}
                data-leak={!!net.leaks[i]}
                onKeyDown={(e) => arrow(e, i)}
                onClick={(e) => {
                  if (!editing || e.detail === 0) tap(i);
                }}
              >
                {mask ? (
                  <Piece
                    mask={mask}
                    index={i}
                    depth={net.depth[i]}
                    leaks={net.leaks[i]}
                  />
                ) : (
                  <Clover at={i} />
                )}
                {highlighted &&
                  (stage === 0 && !hint ? (
                    <Hand className="wp-finger" />
                  ) : (
                    <RotateCw className="wp-finger" />
                  ))}
              </button>
            );
          })}
        </div>
      </section>
      <footer>
        <button
          title="撤销"
          aria-label="撤销"
          disabled={!history.length}
          onClick={() => update(history[0], true)}
        >
          <Undo2 />
        </button>
        <button
          title="重来"
          aria-label="重来"
          onClick={() => {
            setHint(false);
            update(
              custom
                ? editing
                  ? fresh().design
                  : mix(design)
                : levels[stage].start,
            );
          }}
        >
          <RefreshCw />
        </button>
        {editing ? (
          <>
            <button
              aria-label="画水路"
              title="画水路"
              aria-pressed={!rubber}
              onClick={() => setRubber(false)}
            >
              <Pencil />
            </button>
            <button
              aria-label="擦除"
              title="擦除"
              aria-pressed={rubber}
              onClick={() => setRubber(true)}
            >
              <Eraser />
            </button>
          </>
        ) : (
          custom && (
            <button onClick={() => buildMode(true)}>
              <Pencil />
              改花园
            </button>
          )
        )}
        <div className="wp-message" role="status">
          <Droplets />
          {saveError ? "本次进度只保留在当前页面" : guideText}
        </div>
        {editing ? (
          <button
            className="wp-action"
            onClick={() => buildMode(false)}
            disabled={!net.complete || !board.some(movable)}
          >
            <Shuffle />
            打乱挑战
          </button>
        ) : done ? (
          <button
            className="wp-action"
            onClick={() => (custom ? buildMode(false) : changeLevel(stage + 1))}
          >
            {custom ? "再打乱" : stage === studio - 1 ? "造花园" : "下一关"}
            <ArrowRight />
          </button>
        ) : (
          <button
            aria-pressed={hint}
            onClick={() => {
              setHint(!hint);
              play("hint");
            }}
          >
            <Lightbulb />
            提示
          </button>
        )}
      </footer>
      <dialog
        aria-label="选择花园"
        ref={chooser}
        onClick={(e) => {
          if (e.target === chooser.current) chooser.current?.close();
        }}
      >
        <div>
          <header>
            云朵花园 · {cleared.length} / {studio}
            <button aria-label="关闭" onClick={() => chooser.current?.close()}>
              <X />
            </button>
          </header>
          <section>
            {levels.map((l, i) => (
              <button
                key={i}
                onClick={() => changeLevel(i)}
                aria-pressed={stage === i}
              >
                {cleared.includes(i) ? <Check /> : i + 1}
                <span>{l.name}</span>
              </button>
            ))}
          </section>
          <button onClick={() => changeLevel(studio)}>
            <Wrench />
            我的花园
          </button>
        </div>
      </dialog>
    </main>
  );
}
