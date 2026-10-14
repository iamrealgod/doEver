import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Check,
  Download,
  Eraser,
  FlipHorizontal2,
  Grid2X2,
  PaintBucket,
  Pencil,
  Pipette,
  Redo2,
  Trash2,
  Undo2,
  BookOpen,
  Heart,
  Printer,
  X,
  Hand,
  WandSparkles,
  CircleDot,
  Square,
  Images,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import { usePlaySound } from "@/pages/kids/sound";
import { useArtworkAlbum } from "@/pages/kids/useArtworkAlbum";
import { renderBoard } from "./board";
import { download } from "@/utils/output";
import {
  blank,
  flood,
  paint,
  patterns,
  readDraft,
  progress,
  diagram,
  renderPixels,
  swatches,
  type Artwork,
  type Cell,
} from "@/utils/pixel";
import "./pixel.css";

const key = "doever.pixel.v1";
const shelfKey = "doever.pixel.shelf.v1";
function shelf() {
  try {
    const saved = JSON.parse(localStorage.getItem(shelfKey) ?? "[]");
    if (Array.isArray(saved))
      return saved
        .slice(0, 24)
        .map((a) => readDraft(JSON.stringify(a)))
        .filter((a): a is Artwork => !!a);
  } catch {
    return [];
  }
  return [];
}
function same(a: Artwork, b: Artwork) {
  return (
    a.size === b.size &&
    a.guide === b.guide &&
    a.cells.every((c, i) => c === b.cells[i])
  );
}
const tools = [
  ["画笔", Pencil],
  ["橡皮", Eraser],
  ["填充", PaintBucket],
  ["吸色", Pipette],
] as const;
function initialArtwork(): Artwork {
  try {
    return readDraft(localStorage.getItem(key)) ?? patterns[0].art;
  } catch {
    return patterns[0].art;
  }
}
function Preview({ art }: { art: Artwork }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => renderPixels(canvas.current!, art), [art]);
  return <canvas aria-hidden ref={canvas} width={art.size} height={art.size} />;
}

export default function Pixel() {
  const { play } = usePlaySound();
  const [beads, setBeads] = useState(true);
  const [auto, setAuto] = useState(true);
  const {
    items: books,
    remove,
    setRemove,
    add,
    erase,
  } = useArtworkAlbum(shelfKey, shelf, 24);
  const [notice, setNotice] = useState("");
  const [touched, setTouched] = useState(false);
  const [tracing, setTracing] = useState(true);
  const [backup, setBackup] = useState(() => {
    try {
      return readDraft(localStorage.getItem(key + ".backup"));
    } catch {
      return undefined;
    }
  });
  const gallery = useRef<HTMLDialogElement>(null);
  const patternsDialog = useRef<HTMLDialogElement>(null);
  const exportDialog = useRef<HTMLDialogElement>(null);
  const [art, setArt] = useState(initialArtwork),
    [past, setPast] = useState<Artwork[]>([]),
    [future, setFuture] = useState<Artwork[]>([]);
  const [color, setColor] = useState(swatches[0]),
    [tool, setTool] = useState("画笔"),
    [grid, setGrid] = useState(false),
    [mirror, setMirror] = useState(false),
    [original, setOriginal] = useState(false),
    [report, say] = useState("");
  const stroke = useRef<{
    id: number;
    draft: Artwork;
    last: Cell | null;
    ink: string;
    guide?: Artwork;
    mirror: boolean;
  } | null>(null);
  const board = useRef<HTMLCanvasElement>(null);
  const guide = patterns.find((p) => p.name === art.guide)?.art;
  const info = guide && progress(art, guide);
  const assist = guide && auto && tool === "画笔";
  const canMirror = (tool === "画笔" && !assist) || tool === "橡皮";
  useEffect(
    () => renderBoard(board.current!, art, beads, guide),
    [art, beads, guide],
  );
  function choose(value: string) {
    setColor(value);
    if (guide) setAuto(false);
    if (tool !== "填充") setTool("画笔");
  }
  function commit(
    next: Artwork,
    mode: "undo" | "redo" | "edit" | "replace" = "edit",
  ) {
    if (!next || stroke.current) return;
    if (same(art, next)) return;
    const target = patterns.find((p) => p.name === next.guide)?.art;
    play(
      target && progress(next, target).complete && !info?.complete
        ? "finish"
        : "tap",
    );
    setPast(mode === "undo" ? past.slice(1) : [art, ...past].slice(0, 64));
    setFuture(
      mode === "undo"
        ? [art, ...future]
        : mode === "redo"
          ? future.slice(1)
          : [],
    );
    setArt(next);
    if (mode === "replace" && art.cells.some(Boolean)) setBackup(art);
    try {
      if (mode === "replace" && art.cells.some(Boolean))
        localStorage.setItem(key + ".backup", JSON.stringify(art));
      localStorage.setItem(key, JSON.stringify(next));
      say("");
    } catch {
      say("无法保存草稿，请及时下载作品");
    }
  }
  function replace(next: Artwork) {
    commit(next, "replace");
    setTool("画笔");
    setAuto(true);
    setMirror(false);
    gallery.current?.close();
    patternsDialog.current?.close();
  }
  async function writeBooks(task: Promise<string>, msg: string) {
    const error = await task;
    setNotice(error || msg);
    if (!error) play("success");
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
        document.querySelector("dialog[open]") ||
        e.defaultPrevented ||
        (e.target instanceof Element &&
          e.target.closest("input, textarea, .tool-select, [contenteditable]"))
      )
        return;
      const code = e.key.toLowerCase();
      if (code === "z" || code === "y") {
        e.preventDefault();
        if (e.shiftKey || code === "y") commit(future[0], "redo");
        else commit(past[0], "undo");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  function position(e: PointerEvent<HTMLCanvasElement>): Cell | null {
    const box = e.currentTarget.getBoundingClientRect(),
      x = Math.floor(((e.clientX - box.left) * art.size) / box.width),
      y = Math.floor(((e.clientY - box.top) * art.size) / box.height);
    return x >= 0 && x < art.size && y >= 0 && y < art.size ? { x, y } : null;
  }
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const at = position(e);
    if (at && (at.x !== s.last?.x || at.y !== s.last?.y)) {
      const previous = s.draft.cells.slice();
      paint(s.draft, s.last ?? at, at, s.ink, s.mirror, s.guide);
      renderBoard(e.currentTarget, s.draft, beads, guide, previous);
    }
    s.last = at;
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const at = position(e);
    if (!at || stroke.current || !e.isPrimary || ![0, 2].includes(e.button))
      return;
    setTouched(true);
    const draft = { ...art, cells: art.cells.slice() };
    if (e.button === 0 && tool === "吸色") {
      const index = at.y * art.size + at.x;
      const c = art.cells[index] || guide?.cells[index];
      if (c) {
        choose(c);
        say("");
      } else say("这里是透明的，请选有颜色的格子");
      return;
    }
    if (e.button === 0 && tool === "填充") {
      flood(draft, at, color);
      commit(draft);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    stroke.current = {
      id: e.pointerId,
      draft,
      last: null,
      ink: tool === "橡皮" || e.button === 2 ? "" : color,
      mirror: canMirror && mirror,
      guide: assist && e.button === 0 ? guide : undefined,
    };
    draw(e);
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    if (e.type === "pointerup") draw(e);
    stroke.current = null;
    if (e.type === "pointercancel")
      renderBoard(e.currentTarget, art, beads, guide);
    else commit(s.draft);
  }
  function save() {
    const out = document.createElement("canvas");
    out.width = out.height = original ? art.size : 1024;
    renderPixels(out, art);
    out.toBlob((blob) =>
      blob
        ? download(blob, "Pixel-" + out.width + ".png")
        : say("导出失败，请重试"),
    );
  }
  const size = art.size;
  const hasInk = art.cells.some(Boolean);
  return (
    <section className="pixel-editor">
      <div className="pixel-layout">
        <div className="pixel-stage">
          <div className={beads ? "pixel-board" : "pixel-board pixel-flat"}>
            <canvas
              width={1536}
              height={1536}
              aria-label={size + " × " + size + " 像素画布"}
              ref={board}
              onPointerDown={start}
              onPointerMove={draw}
              onPointerUp={finish}
              onPointerCancel={finish}
              onLostPointerCapture={finish}
              onContextMenu={(e) => e.preventDefault()}
            />
            {!touched && !guide && (
              <Hand
                className="pixel-point"
                aria-hidden
                fill="white"
                size={37}
              />
            )}
            {grid && (
              <div
                className="pixel-grid"
                style={{ backgroundSize: 100 / size + "% " + 100 / size + "%" }}
              />
            )}
            {canMirror && mirror && <div className="pixel-axis" />}
          </div>
          {info && (
            <div className="pixel-guide line">
              <button
                aria-pressed={!!assist}
                onClick={() => {
                  setAuto(!assist);
                  setTool("画笔");
                  setMirror(false);
                }}
              >
                <WandSparkles size={20} />
                自动配色
              </button>
              <strong role="status">
                {info.complete
                  ? "完成啦！"
                  : info.matched +
                    " / " +
                    info.total +
                    (info.extras ? "　多了 " + info.extras + " 颗" : "")}
              </strong>
              <button
                onClick={() => commit({ size, cells: art.cells })}
                title="退出临摹"
                aria-label="退出临摹"
              >
                <X />
              </button>
            </div>
          )}
        </div>
        <div className="pixel-bar">
          {tools.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={name === tool}
              title={name}
              aria-label={name}
              onClick={() => setTool(name)}
            >
              <Icon />
            </button>
          ))}
          <hr />
          <button
            title="左右对称绘制"
            aria-label="左右对称绘制"
            aria-pressed={canMirror && mirror}
            disabled={!canMirror}
            onClick={() => setMirror(!mirror)}
          >
            <FlipHorizontal2 />
          </button>
          <button
            title="网格"
            aria-label="网格"
            aria-pressed={grid}
            onClick={() => setGrid(!grid)}
          >
            <Grid2X2 />
          </button>
          <hr />
          <button
            title="撤销"
            aria-label="撤销"
            disabled={!past.length}
            onClick={() => commit(past[0], "undo")}
          >
            <Undo2 />
          </button>
          <button
            title="重做"
            aria-label="重做"
            disabled={!future.length}
            onClick={() => commit(future[0], "redo")}
          >
            <Redo2 />
          </button>
        </div>
        <aside>
          <div className="line pixel-mode">
            <button aria-pressed={beads} onClick={() => setBeads(true)}>
              <CircleDot />
              拼豆
            </button>
            <button aria-pressed={!beads} onClick={() => setBeads(false)}>
              <Square />
              像素
            </button>
          </div>
          <div className="line">
            <ToolSelect
              label="新建画布"
              value={String(size)}
              onChange={(value) => replace(blank(Number(value)))}
              options={[8, 16, 32].map((n) => ({
                value: String(n),
                label: `${size === n ? "" : "新建 "}${n} × ${n}`,
              }))}
            />
            <button
              disabled={!hasInk && !guide}
              onClick={() => replace(blank(size))}
            >
              <Trash2 size={17} />
              清空
            </button>
          </div>
          <div className="line pixel-label">
            <strong>颜色</strong>
            <label className="pixel-custom">
              {color.toUpperCase()}
              <input
                type="color"
                aria-label="自定义颜色"
                value={color}
                onChange={(e) => choose(e.target.value)}
              />
            </label>
          </div>
          <div className="pixel-colors">
            {swatches.map((c) => (
              <button
                key={c}
                aria-pressed={color === c}
                aria-label={c}
                title={c}
                style={{ backgroundColor: c }}
                onClick={() => choose(c)}
              >
                {color === c && <Check strokeWidth={3} size={20} />}
              </button>
            ))}
          </div>
          <div className="line pixel-actions">
            <button onClick={() => patternsDialog.current?.showModal()}>
              <BookOpen />
              图案
            </button>
            <button
              onClick={() => {
                setRemove(undefined);
                setNotice("");
                gallery.current?.showModal();
              }}
            >
              <Images />
              作品集
            </button>
            <button
              className="primary"
              disabled={!hasInk}
              onClick={() => exportDialog.current?.showModal()}
            >
              <Download />
              导出作品
            </button>
          </div>
          <p role="status">
            {report ||
              (guide
                ? "临摹 · " + art.guide
                : "本机草稿 · " + art.cells.filter(Boolean).length + " 颗")}
          </p>
        </aside>
      </div>
      <dialog ref={patternsDialog} aria-label="图案">
        <div className="line">
          <strong>图案</strong>
          <button
            aria-label="关闭"
            onClick={() => patternsDialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="line pixel-mode">
          <button aria-pressed={tracing} onClick={() => setTracing(true)}>
            临摹
          </button>
          <button aria-pressed={!tracing} onClick={() => setTracing(false)}>
            打开原图
          </button>
        </div>
        <div className="pixel-patterns">
          {patterns.map((p) => (
            <button
              key={p.name}
              aria-label={p.name}
              title={p.name}
              onClick={() =>
                replace(
                  tracing ? { ...blank(p.art.size), guide: p.name } : p.art,
                )
              }
            >
              <Preview art={p.art} />
              {p.name}
            </button>
          ))}
        </div>
      </dialog>
      <dialog ref={gallery} aria-label="作品集">
        <div className="line">
          <strong>我的作品集 · {books.length}/24</strong>
          <button aria-label="关闭" onClick={() => gallery.current?.close()}>
            <X />
          </button>
        </div>
        <button
          className="primary"
          disabled={!hasInk}
          onClick={() => {
            void writeBooks(add(art, same), "已收藏在这台设备上");
          }}
        >
          <Heart />
          收藏当前作品
        </button>
        <p role="status">{notice || "仅保存在此浏览器"}</p>
        {backup && (
          <button className="pixel-backup" onClick={() => replace(backup)}>
            <Preview art={backup} />
            恢复上一张画
          </button>
        )}
        <div className="pixel-patterns">
          {books.map((a, i) => (
            <div key={i}>
              <button
                aria-label={"打开作品 " + (i + 1)}
                onClick={() => replace(a)}
              >
                <Preview art={a} />
              </button>
              {remove === i ? (
                <div className="line">
                  <button
                    aria-label="取消删除"
                    onClick={() => setRemove(undefined)}
                  >
                    <X />
                  </button>
                  <button
                    aria-label="确认删除"
                    onClick={() => writeBooks(erase(i), "已移除")}
                  >
                    <Check />
                  </button>
                </div>
              ) : (
                <button
                  aria-label={"删除作品 " + (i + 1)}
                  onClick={() => {
                    setRemove(i);
                    setNotice("移除这幅收藏吗？");
                  }}
                >
                  <Trash2 size={20} />
                </button>
              )}
            </div>
          ))}
        </div>
      </dialog>
      <dialog ref={exportDialog} aria-label="导出作品">
        <div className="line">
          <strong>导出作品</strong>
          <button
            aria-label="关闭"
            onClick={() => exportDialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="pixel-output">
          <Preview art={art} />
        </div>
        <div className="pixel-save">
          <ToolSelect
            label="导出尺寸"
            value={original ? "raw" : "large"}
            onChange={(value) => setOriginal(value === "raw")}
            options={[
              { value: "large", label: "1024 × 1024" },
              { value: "raw", label: "原尺寸" },
            ]}
          />
          <button
            className="primary"
            disabled={!art.cells.some(Boolean)}
            onClick={save}
          >
            <Download size={18} />
            下载 PNG
          </button>
        </div>
        <button
          className="pixel-print"
          onClick={() =>
            download(
              new Blob([diagram(art)], { type: "image/svg+xml" }),
              "Bead-" + size + ".svg",
            )
          }
        >
          <Printer />
          下载拼豆图纸
        </button>
        <p role="status">
          {report ||
            size +
              " × " +
              size +
              " 格 · " +
              art.cells.filter(Boolean).length +
              " 颗"}
        </p>
      </dialog>
    </section>
  );
}
