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
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import { download } from "@/utils/output";
import {
  blank,
  flood,
  paint,
  patterns,
  readDraft,
  renderPixels,
  swatches,
  type Artwork,
  type Cell,
} from "@/utils/pixel";
import "./pixel.css";

const key = "doever.pixel.v1";
const tools = [
  ["画笔", Pencil],
  ["橡皮", Eraser],
  ["填充", PaintBucket],
  ["吸色", Pipette],
] as const;
function initialArtwork() {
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
  const [art, setArt] = useState(initialArtwork),
    [past, setPast] = useState<Artwork[]>([]),
    [future, setFuture] = useState<Artwork[]>([]);
  const [color, setColor] = useState(swatches[0]),
    [tool, setTool] = useState("画笔"),
    [grid, setGrid] = useState(true),
    [mirror, setMirror] = useState(false),
    [original, setOriginal] = useState(false),
    [report, say] = useState("");
  const stroke = useRef<{
    id: number;
    draft: Artwork;
    last: Cell | null;
    ink: string;
  } | null>(null);
  const board = useRef<HTMLCanvasElement>(null);
  useEffect(() => renderPixels(board.current!, art), [art]);
  function choose(value: string) {
    setColor(value);
    if (tool !== "填充") setTool("画笔");
  }
  function commit(next: Artwork, mode: "undo" | "redo" | "edit" = "edit") {
    if (!next || stroke.current) return;
    if (
      next.size === art.size &&
      art.cells.every((c, i) => next.cells[i] === c)
    )
      return;
    setPast(mode === "undo" ? past.slice(1) : [art, ...past].slice(0, 64));
    setFuture(
      mode === "undo"
        ? [art, ...future]
        : mode === "redo"
          ? future.slice(1)
          : [],
    );
    setArt(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      say("");
    } catch {
      say("无法保存草稿，请及时下载作品");
    }
  }
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        !(e.ctrlKey || e.metaKey) ||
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
      paint(s.draft, s.last ?? at, at, s.ink, canMirror && mirror);
      renderPixels(e.currentTarget, s.draft);
    }
    s.last = at;
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    const at = position(e);
    if (!at || stroke.current || !e.isPrimary || ![0, 2].includes(e.button))
      return;
    const draft = { size: art.size, cells: art.cells.slice() };
    if (e.button === 0 && tool === "吸色") {
      const c = art.cells[at.y * art.size + at.x];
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
    };
    draw(e);
  }
  function finish(e: PointerEvent<HTMLCanvasElement>) {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    if (e.type === "pointerup") draw(e);
    stroke.current = null;
    commit(s.draft);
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
  const canMirror = tool === "画笔" || tool === "橡皮";
  return (
    <main className="studio">
      <section className="pixel-editor">
      <div className="pixel-stage">
        <div className="pixel-board">
          <canvas
            width={512}
            height={512}
            aria-label={size + " × " + size + " 像素画布"}
            ref={board}
            onPointerDown={start}
            onPointerMove={draw}
            onPointerUp={finish}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
            onContextMenu={(e) => e.preventDefault()}
          />
          {grid && (
            <div
              className="pixel-grid"
              style={{ backgroundSize: 100 / size + "% " + 100 / size + "%" }}
            />
          )}
          {canMirror && mirror && <div className="pixel-axis" />}
        </div>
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
        <div className="line">
          <strong>画布</strong>
          <ToolSelect
            label="新建画布"
            value={String(size)}
            onChange={(value) => commit(blank(Number(value)))}
            options={[8, 16, 32].map((n) => ({
              value: String(n),
              label: `${size === n ? "" : "新建 "}${n} × ${n}`,
            }))}
          />
          <button onClick={() => commit(blank(size))}>
            <Trash2 size={17} />
            清空
          </button>
        </div>
        <div className="line">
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
              style={{ background: c }}
              onClick={() => choose(c)}
            >
              {color === c && <Check strokeWidth={3} size={20} />}
            </button>
          ))}
        </div>
        <strong>图案</strong>
        <div className="pixel-patterns">
          {patterns.map((p) => (
            <button
              key={p.name}
              aria-label={p.name}
              title={p.name}
              onClick={() => commit(p.art)}
            >
              <Preview art={p.art} />
            </button>
          ))}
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
        <p role="status">{report || "草稿仅保存在此浏览器"}</p>
      </aside>
      </section>
    </main>
  );
}
