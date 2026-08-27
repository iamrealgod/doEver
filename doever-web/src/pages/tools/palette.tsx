import { useState, useEffect, useRef } from "react";
import { copy, download } from "@/utils/output";
import { poster, remix, extract, ink } from "@/utils/color";
import "./palette.css";
const initial = ["#FFE2B9", "#F56332", "#739A86", "#183F3A", "#FED378"];
export default function Palette() {
  const [colors, set] = useState(initial),
    [locked, lock] = useState<number[]>([]),
    [past, remember] = useState<string[][]>([]),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    input = useRef<HTMLInputElement>(null);
  function change(next: string[]) {
    remember((prev) => [colors, ...prev].slice(0, 20));
    set(next);
    say("");
  }
  function mix(next: string[]) {
    let j = 0;
    change(
      colors.map((color, i) =>
        locked.includes(i) ? color : next[j++ % next.length],
      ),
    );
  }
  async function read(file?: File) {
    if (!file || busy) return;
    if (locked.length === 5) return say("请先解锁一种颜色");
    wait(true);
    try {
      mix(await extract(file));
      say("已从图片取色");
    } catch {
      say("请选择 8 MB 以内、有可见内容的 JPG、PNG 或 WebP 图片");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    poster(canvas.current!, colors);
  }, [colors]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.code === "Space" && e.target === document.body && !e.repeat) {
        e.preventDefault();
        if (!busy && locked.length < 5) mix(remix());
      }
    }
    function paste(e: ClipboardEvent) {
      void read(e.clipboardData?.files[0]);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
    };
  });
  return (
    <section
      className="stack palette"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void read(e.dataTransfer.files[0]);
      }}
    >
      <div className="line">
        <div className="actions">
          <button
            className="primary"
            disabled={busy || locked.length === 5}
            onClick={() => mix(remix())}
          >
            换一组 ␣
          </button>
          <button disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "取色中…" : "图片取色"}
          </button>
          <input
            hidden
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            disabled={busy || !past.length}
            onClick={() => {
              set(past[0]);
              remember(past.slice(1));
              say("");
            }}
          >
            撤销
          </button>
        </div>
        <p role="status">
          {message ||
            (locked.length === 5
              ? "请解锁后再换色"
              : "空格换色 · 可拖入或粘贴图片")}
        </p>
      </div>
      <div className="swatches">
        {colors.map((color, i) => (
          <div key={i} style={{ background: color, color: ink(color) }}>
            <button
              disabled={busy}
              aria-pressed={locked.includes(i)}
              onClick={() =>
                lock(
                  locked.includes(i)
                    ? locked.filter((x) => x !== i)
                    : [...locked, i],
                )
              }
            >
              {locked.includes(i) ? "已锁定" : "锁定"}
            </button>
            <button
              onClick={() => copy(color, say)}
              aria-label={"复制 " + color}
            >
              {color}
            </button>
          </div>
        ))}
      </div>
      <div className="line">
        <strong>海报预览</strong>
        <div className="actions">
          <button
            onClick={() =>
              copy(
                ":root {\n" +
                  colors
                    .map((c, i) => "  --color-" + (i + 1) + ": " + c + ";")
                    .join("\n") +
                  "\n}",
                say,
              )
            }
          >
            复制 CSS
          </button>
          <button
            onClick={() =>
              canvas.current?.toBlob((blob) =>
                blob ? download(blob, "Solstice.png") : say("导出失败"),
              )
            }
          >
            下载海报 ↓
          </button>
        </div>
      </div>
      <canvas
        ref={canvas}
        width="1600"
        height="800"
        aria-label="使用当前五种颜色绘制的山湖日落海报"
      />
    </section>
  );
}
