import { useEffect, useRef, useState, useReducer, type ReactNode } from "react";
import {
  Axis3D,
  BookOpen,
  Brush,
  Check,
  CheckCheck,
  Download,
  Eraser,
  Heart,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  Sparkles,
  Telescope,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { usePlaySound } from "@/pages/kids/sound";
import { useArtworkAlbum } from "@/pages/kids/useArtworkAlbum";
import { download } from "@/utils/output";
import {
  copies,
  isDrawing,
  palette,
  render,
  trails,
  trailStroke,
  welcome,
} from "./drawing";
import { Wheel, Preview } from "./Wheel";
import type { Drawing, Mode } from "./types";
import "./magic.css";

const modes = [
  ["mirror", "镜像"],
  ["rotate", "旋转"],
  ["kaleidoscope", "万花筒"],
] as const;
const draftKey = "doever.kids.symmetry.v1";
const albumKey = draftKey + ".album";
const demo = welcome();

function readAlbum(): Drawing[] {
  try {
    const entries = JSON.parse(localStorage.getItem(albumKey) ?? "[]");
    if (Array.isArray(entries)) return entries.slice(0, 8).filter(isDrawing);
  } catch {
    /* 只在本机有存储权限时读取。 */
  }
  return [];
}

function readDraft() {
  try {
    const drawing = JSON.parse(localStorage.getItem(draftKey) ?? "null");
    if (isDrawing(drawing)) return drawing;
  } catch {
    /* 存储不可用仍可绘画。 */
  }
  return demo;
}

type Sketchbook = { past: Drawing[]; present: Drawing; future: Drawing[] };

function edit(
  { past, present, future }: Sketchbook,
  action: Drawing | "undo" | "redo",
): Sketchbook {
  if (action === "undo")
    return past.length
      ? { past: past.slice(1), present: past[0], future: [present, ...future] }
      : { past, present, future };
  if (action === "redo")
    return future.length
      ? {
          past: [present, ...past],
          present: future[0],
          future: future.slice(1),
        }
      : { past, present, future };
  return { past: [present, ...past].slice(0, 64), present: action, future: [] };
}

function trailExample(index: number) {
  const { mode, count, stars } = trails[index];
  const drawing: Drawing = { mode, count, trail: index, strokes: [] };
  for (const i of stars.keys())
    drawing.strokes.push(trailStroke(drawing, palette[i % 3][1], 30));
  return drawing;
}

function ModePicture({ mode }: { mode: Mode }) {
  return (
    <svg viewBox="-24 -24 48 48" width="42" height="42" aria-hidden>
      {copies(mode, 4).map(([a, b, c, d], i) => (
        <path
          key={i}
          fill={i % 2 === 0 ? "#ffc367" : "#69efe4"}
          d={
            mode === "mirror"
              ? "M3 -10Q26 -26 19 -4L14 1Q22 8 14 14Q10 17 3 5Z"
              : mode === "rotate"
                ? "M0 0V-21Q20 -22 13 -14Z"
                : "M0 -21Q11 -18 6 -9L0 -2Q6 -12 0 -21"
          }
          transform={"matrix(" + [a, b, c, d, 0, 0].join(" ") + ")"}
        />
      ))}
      {mode === "mirror" && (
        <path
          d="M0 -20V20"
          stroke="currentColor"
          strokeWidth={2}
          strokeDasharray="3"
        />
      )}
    </svg>
  );
}

function Sheet({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="magic-sheet"
      ref={ref}
      aria-label={title}
      onCancel={close}
    >
      <div className="magic-heading">
        <h2>{title}</h2>
        <button aria-label="关闭" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export default function Symmetry() {
  const { play } = usePlaySound();
  const [book, dispatch] = useReducer(edit, undefined, () => ({
    past: [],
    present: readDraft(),
    future: [],
  }));
  const drawing = book.present;
  const [color, setColor] = useState(palette[0][1]);
  const [width, setWidth] = useState(16);
  const [eraser, setEraser] = useState(false);
  const [guides, setGuides] = useState(true);
  const [spin, setSpin] = useState(false);
  const {
    items: album,
    remove,
    setRemove,
    add,
    erase,
  } = useArtworkAlbum(albumKey, readAlbum, 8);
  const [sheet, setSheet] = useState<"trail" | "album">();
  const [message, say] = useState("");
  const [draftIssue, setDraftIssue] = useState(false);
  const [albumIssue, setAlbumIssue] = useState("");
  const trail = drawing.trail === undefined ? undefined : trails[drawing.trail];
  const hasArt = drawing.strokes.some((s) => s.ink);
  const example = drawing === demo;

  useEffect(() => {
    if (example && !book.future.length) return;
    let failed = false;
    try {
      localStorage.setItem(draftKey, JSON.stringify(drawing));
    } catch {
      failed = true;
    }
    queueMicrotask(() => setDraftIssue(failed));
  }, [drawing, example, book.future.length]);

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => say(""), 2800);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || sheet) return;
      if (
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        setSpin(false);
        dispatch(e.shiftKey || e.key.toLowerCase() === "y" ? "redo" : "undo");
        say("");
      }
      if (e.key === "Escape") setSpin(false);
    }
    function pause() {
      if (document.hidden) setSpin(false);
    }
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("keydown", key);
    };
  }, [sheet]);

  function change(action: Drawing | "undo" | "redo") {
    setSpin(false);
    dispatch(action);
    say("");
  }
  async function save() {
    const error = await add(drawing);
    setAlbumIssue(error);
    if (!error) {
      play("success");
      say("已收进作品册");
    }
  }

  function exportPicture() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2048;
    render(canvas, drawing);
    const ctx = canvas.getContext("2d")!;
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    ctx.arc(1024, 1024, 1024, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#092439";
    ctx.fillRect(0, 0, 2048, 2048);
    canvas.toBlob((blob) => {
      if (!blob) {
        say("图片没准备好，再试一次");
        return;
      }
      download(blob, "魔法对称画.png");
      play("success");
    });
  }

  function startTrail(index: number) {
    const { mode, count } = trails[index];
    change({ mode, count, strokes: [], trail: index });
    setSheet(undefined);
    setEraser(false);
    play("hint");
  }

  function choose(ink: string) {
    setColor(ink);
    setEraser(false);
    play("tap");
  }

  function countBy(delta: number) {
    change({ ...drawing, count: drawing.count + delta, trail: undefined });
    play("step");
  }

  return (
    <main className="magic-world">
      <div className="magic-sky" aria-hidden />
      <div className="magic-desk">
        <section className="magic-modes" aria-label="对称魔法">
          {modes.map(([mode, name]) => (
            <button
              key={mode}
              aria-pressed={drawing.mode === mode}
              disabled={!!trail}
              onClick={() => {
                if (drawing.mode !== mode) change({ ...drawing, mode });
                play("step");
              }}
            >
              <ModePicture mode={mode} />
              {name}
            </button>
          ))}
          <div className="magic-count">
            <button
              type="button"
              aria-label="减少一份"
              disabled={
                !!trail || drawing.count === 2 || drawing.mode === "mirror"
              }
              onClick={() => countBy(-1)}
            >
              <Minus size={20} />
            </button>
            <strong>
              {drawing.mode === "mirror"
                ? "左右"
                : drawing.count + (drawing.mode === "rotate" ? "份" : "轴")}
            </strong>
            <button
              type="button"
              aria-label="增加一份"
              disabled={
                !!trail || drawing.count === 12 || drawing.mode === "mirror"
              }
              onClick={() => countBy(1)}
            >
              <Plus size={20} />
            </button>
          </div>
          <button
            className="magic-trails"
            onClick={() => {
              setSheet("trail");
              setSpin(false);
              play("tap");
            }}
          >
            <Telescope size={24} /> 连星星
          </button>
        </section>

        <section className="magic-stage">
          <div className="magic-message" role="status">
            <Sparkles size={18} fill="currentColor" />
            {message ||
              (trail
                ? trail.title +
                  " · 点亮金星 " +
                  drawing.strokes.length +
                  " / " +
                  trail.stars.length
                : spin
                  ? "星盘转起来了！"
                  : example
                    ? "画一笔，开一朵花"
                    : drawing.mode === "mirror"
                      ? "一笔画出左右两边"
                      : drawing.mode === "rotate"
                        ? "一笔转出 " + drawing.count + " 份"
                        : "一笔变出 " + drawing.count * 2 + " 笔")}
            {trail && (
              <button
                onClick={() => {
                  change({ ...drawing, trail: undefined });
                }}
              >
                自由画
              </button>
            )}
          </div>
          <Wheel
            drawing={drawing}
            ink={eraser && !trail ? "" : color}
            width={eraser && !trail ? Math.max(36, width) : width}
            guides={guides}
            spinning={spin}
            example={example}
            stop={() => setSpin(false)}
            onCommit={change}
            onLimit={() => say("画纸满了，收进作品册再换一张吧")}
            onStep={(done) => {
              if (done) say("星星都亮了，给它添一笔吧！");
              play(done ? "finish" : "step");
            }}
          />
        </section>

        <section className="magic-brushes" aria-label="画笔">
          <div className="magic-inks">
            {palette.map(([label, ink]) => (
              <button
                key={ink}
                title={label}
                aria-label={label}
                aria-pressed={!eraser && ink === color}
                onClick={() => choose(ink)}
              >
                <span style={{ backgroundColor: ink }}>
                  {!eraser && ink === color && <Check strokeWidth={3} />}
                </span>
              </button>
            ))}
            <label title="自选颜色">
              <input
                type="color"
                value={color}
                onChange={(e) => choose(e.target.value)}
                aria-label="自选颜色"
              />
              <span>
                {!eraser && !palette.some(([, c]) => c === color) && (
                  <Check strokeWidth={3} />
                )}
              </span>
            </label>
          </div>
          <div className="magic-brush-tools">
            <button
              aria-label="画笔"
              aria-pressed={!eraser}
              title="画笔"
              onClick={() => setEraser(false)}
            >
              <Brush size={24} />
            </button>
            <button
              aria-label="橡皮"
              aria-pressed={eraser}
              disabled={!!trail}
              title="橡皮"
              onClick={() => setEraser(true)}
            >
              <Eraser size={24} />
            </button>
          </div>
          <label
            className="magic-size"
            style={{ color: eraser ? "#fff" : color }}
          >
            <input
              aria-label="笔触粗细"
              type="range"
              min="4"
              max="56"
              step="2"
              value={width}
              onChange={(e) => setWidth(+e.target.value)}
            />
          </label>
          <button
            className="magic-guides"
            aria-pressed={guides}
            title="辅助线"
            onClick={() => setGuides(!guides)}
          >
            <Axis3D size={22} />
            辅助线
          </button>
        </section>

        <section className="magic-actions" aria-label="画纸和作品">
          <button
            aria-label="撤销"
            title="撤销"
            disabled={!book.past.length}
            onClick={() => change("undo")}
          >
            <Undo2 />
          </button>
          <button
            aria-label="重做"
            title="重做"
            disabled={!book.future.length}
            onClick={() => change("redo")}
          >
            <Redo2 />
          </button>
          <button
            title="新画纸"
            aria-label="新画纸"
            onClick={() => {
              setEraser(false);
              change({ mode: drawing.mode, count: drawing.count, strokes: [] });
            }}
          >
            <Plus />
            <span>新画纸</span>
          </button>
          <button
            aria-label={spin ? "暂停" : "转一转"}
            title={spin ? "暂停" : "转一转"}
            className="magic-spin"
            aria-pressed={spin}
            disabled={!hasArt || !!trail}
            onClick={() => {
              setSpin(!spin);
              play("tap");
              say("");
            }}
          >
            {spin ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
            <span>{spin ? "暂停" : "转一转"}</span>
          </button>
          <button
            aria-label="收藏"
            title="收藏"
            disabled={!hasArt}
            onClick={() => {
              if (album.length >= 8) {
                setSheet("album");
                return;
              }
              save();
            }}
          >
            <Heart />
            <span>收藏</span>
          </button>
          <button
            aria-label="作品册"
            title="作品册"
            onClick={() => {
              setSpin(false);
              setSheet("album");
              setRemove(undefined);
            }}
          >
            <BookOpen />
            <span>作品册</span>
          </button>
          <button
            aria-label="下载 PNG"
            title="下载 PNG"
            disabled={!hasArt}
            onClick={exportPicture}
          >
            <Download />
            <span>下载</span>
          </button>
        </section>
        {(draftIssue || albumIssue) && (
          <div className="magic-issue" role="alert">
            {albumIssue || "本机没能保存，请下载图片"}
          </div>
        )}
      </div>
      {sheet === "trail" && (
        <Sheet title="连星星" close={() => setSheet(undefined)}>
          <div className="magic-thumbs">
            {trails.map(({ title }, i) => (
              <button key={title} onClick={() => startTrail(i)}>
                <Preview drawing={trailExample(i)} />
                {i + 1} · {title}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {sheet === "album" && (
        <Sheet title="我的作品册" close={() => setSheet(undefined)}>
          <p>
            {albumIssue
              ? albumIssue
              : album.length >= 8
                ? "作品册满了，先移走一张吧"
                : album.length
                  ? "保存在这台设备上"
                  : "点爱心，收藏第一幅画吧"}
          </p>
          <div className="magic-thumbs">
            {album.map((entry, i) => (
              <div key={i}>
                <button
                  aria-label={"打开作品 " + (i + 1)}
                  onClick={() => {
                    setSheet(undefined);
                    change(entry);
                    setEraser(false);
                  }}
                >
                  <Preview drawing={entry} />
                </button>
                {i === remove ? (
                  <div className="magic-remove">
                    <button
                      aria-label="取消"
                      onClick={() => setRemove(undefined)}
                    >
                      <X />
                    </button>
                    <button
                      aria-label="确认移走"
                      onClick={() => erase(i).then(setAlbumIssue)}
                    >
                      <CheckCheck />
                    </button>
                  </div>
                ) : (
                  <button
                    aria-label={"移走作品 " + (i + 1)}
                    onClick={() => setRemove(i)}
                  >
                    <Trash2 size={20} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </main>
  );
}
