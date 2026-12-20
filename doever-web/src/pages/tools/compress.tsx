import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  Download,
  ImagePlus,
  LockKeyhole,
  MoveHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import { useImagePaste } from "@/hooks/useImagePaste";
import { compress, formatBytes, saving } from "@/utils/compress";
import { canvasBlob, decodeImage, imageAccept } from "@/utils/image";
import { download } from "@/utils/output";
import "./compress.css";

const batchSize = 10;
const samplePath = "/portfolio/compress-sample.jpg";

async function processFile(
  file: File,
  options: Parameters<typeof compress>[1],
  signal: AbortSignal,
) {
  const image = await decodeImage(file);
  const source = {
    width: image.naturalWidth,
    height: image.naturalHeight,
    size: file.size,
  };
  const canvas = document.createElement("canvas");
  canvas.width = 0;
  try {
    const result = await compress(source, options, (width, height, q) => {
      signal.throwIfAborted();
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) throw new Error("画布不可用，请换用其他浏览器");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, 0, 0, width, height);
      }
      return canvasBlob(canvas, "image/jpeg", q / 100);
    });
    const stem = file.name
      .replace(/\.[^.]*$/, "")
      .replace(/[\\/:*?"<>|]/g, "_");
    return { ...result, source, name: (stem || "DoEver") + "-压缩.jpg" };
  } finally {
    canvas.width = canvas.height = 0;
    image.removeAttribute("src");
  }
}

type Output = Awaited<ReturnType<typeof processFile>>;
type Row = { result?: Output; error?: string };

function PreviewImage({ file }: { file: Blob }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const element = image.current!;
    element.src = url;
    return () => {
      element.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return <img ref={image} draggable={false} alt="" />;
}

function Comparison({
  file,
  row,
  title,
  pending,
  preview,
}: {
  file?: File;
  row?: Row;
  title: string;
  pending: string;
  preview: boolean;
}) {
  const [split, move] = useState(50);
  const [showHint, setShowHint] = useState(true);
  const [zoom, magnify] = useState(false);
  const out = row?.result;
  const size = out?.file.size || 0;
  return (
    <section className="cp-view" aria-label="图片对比">
      <div className="cp-photo">
        {file && out ? (
          <>
            <div className={zoom ? "cp-detail" : ""}>
              <PreviewImage file={out.file} />
            </div>
            <div
              style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
              className={zoom ? "cp-detail" : ""}
            >
              <PreviewImage file={file} />
            </div>
            <span className="cp-before">原图</span>
            <span className="cp-after">压缩后</span>
            <input
              type="range"
              aria-label="左右拖动，对比原图与压缩后的画质"
              title="左右拖动，对比画质"
              aria-valuetext={"左侧原图占 " + split + "%"}
              value={split}
              onChange={(e) => {
                setShowHint(false);
                move(+e.target.value);
              }}
            />
            <div className="cp-handle" style={{ left: split + "%" }}>
              {showHint && (
                <span className="cp-hint" aria-hidden="true">
                  左右拖动，对比画质
                </span>
              )}
              <MoveHorizontal />
            </div>
            <button
              type="button"
              className="cp-zoom"
              aria-pressed={zoom}
              title={zoom ? "恢复全图" : "放大 2.5 倍对比细节"}
              aria-label={zoom ? "恢复全图" : "放大 2.5 倍对比细节"}
              onClick={() => magnify(!zoom)}
            >
              {zoom ? <ZoomOut /> : <ZoomIn />}
              {zoom ? "1×" : "2.5×"}
            </button>
          </>
        ) : (
          <>
            {preview && file && !row?.error && (
              <div>
                <PreviewImage file={file} />
              </div>
            )}
            <span role="status">{row?.error || pending}</span>
          </>
        )}
      </div>
      <div className="cp-readout">
        <div className="cp-meter">
          <strong className={file && size > file.size ? "cp-grew" : ""}>
            {file && out ? saving(file.size, size) : "—"}
          </strong>
          <div>
            <i
              style={{
                width:
                  (file && out
                    ? Math.max(0, 100 - (100 * size) / file.size)
                    : 0) + "%",
              }}
            />
          </div>
        </div>
        <div className="cp-stats">
          <div>
            {file ? formatBytes(file.size) : "—"}
            <small>{out && out.source.width + " × " + out.source.height}</small>
          </div>
          <ArrowRight aria-hidden />
          <div>
            {out ? formatBytes(size) : "—"}
            <small>{out && out.width + " × " + out.height}</small>
          </div>
        </div>
      </div>
      <div className="cp-meta">
        <span title={title}>{title}</span>
        {out && <small title={size + " 字节"}>JPG · 画质 {out.quality}</small>}
      </div>
    </section>
  );
}

export default function Compress({ initialFile }: { initialFile?: File }) {
  const [files, setFiles] = useState<File[]>(initialFile ? [initialFile] : []);
  const [sample, setSample] = useState<File>();
  const [sampleError, setSampleError] = useState(false);
  const [idx, select] = useState(0);
  const [target, setTarget] = useState(true);
  const [kb, setKB] = useState("200");
  const [quality, setQuality] = useState(82);
  const [maxEdge, setEdge] = useState(4096);
  const [notice, notify] = useState("");
  const [packing, setPacking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const invalid = target && (!/^\d+$/.test(kb) || +kb < 1 || +kb > 20480);
  const queue = useMemo(
    () => (files.length ? files : sample ? [sample] : []),
    [files, sample],
  );
  const options = useMemo(
    () => ({ maxEdge, ...(target ? { limitKB: +kb } : { quality }) }),
    [maxEdge, target, kb, quality],
  );
  const cache = useRef(
    new WeakMap<File, { options: typeof options; result: Output }>(),
  );
  const work = useRef(Promise.resolve());
  const archive = useRef<AbortController>();
  const job = useMemo(() => ({ files: queue, options }), [queue, options]);
  const [batch, update] = useState<{ job: typeof job; rows: Row[] }>();
  const rows = !invalid && batch?.job === job ? batch.rows : [];
  const row = rows[idx];
  const result = row?.result;
  const current = queue[idx];
  const finished = rows.length === queue.length;
  const ready = rows.filter((r) => r.result).length;

  useEffect(() => {
    if (files.length || sample) return;
    const controller = new AbortController();
    fetch(samplePath, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.blob();
      })
      .then((blob) =>
        setSample(new File([blob], "DoEver.jpg", { type: blob.type })),
      )
      .catch(() => {
        if (!controller.signal.aborted) setSampleError(true);
      });
    return () => controller.abort();
  }, [files.length, sample]);

  useEffect(() => {
    if (invalid || !job.files.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function run() {
      const next: Row[] = [];
      for (const file of job.files) {
        if (signal.aborted) return;
        try {
          const hit = cache.current.get(file);
          const result =
            hit?.options === job.options
              ? hit.result
              : await processFile(file, job.options, signal);
          if (signal.aborted) return;
          cache.current.set(file, { options: job.options, result });
          next.push({ result });
        } catch (error) {
          next.push({
            error:
              error instanceof Error ? error.message : "压缩失败，请更换图片",
          });
        }
        if (signal.aborted) return;
        update({ job, rows: [...next] });
      }
    }
    const timer = setTimeout(() => {
      // 浏览器编码无法中途取消。等上一轮释放画布，再处理最新参数。
      work.current = work.current.then(run);
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [invalid, job]);

  function add(incoming: File[]) {
    if (!incoming.length || packing) return;
    const all = files.concat(incoming);
    notify(all.length > batchSize ? "每批最多 10 张，多出的图片未添加" : "");
    if (files.length < batchSize) select(files.length);
    setFiles(all.slice(0, batchSize));
  }
  useImagePaste(add);
  useEffect(() => () => archive.current?.abort(), []);

  async function saveAll() {
    const controller = new AbortController();
    archive.current = controller;
    setPacking(true);
    notify("");
    try {
      const { Zip, ZipPassThrough } = await import("fflate");
      const parts: Blob[] = [];
      const zip = new Zip((error, data) => {
        if (error) throw error;
        parts.push(new Blob([data]));
      });
      // JPG 已压缩。每次只读取 1 MiB，避免在 JS 堆里拼出两份完整的压缩包。
      const chunk = 1024 * 1024;
      for (const [index, { result }] of rows.entries()) {
        if (!result) continue;
        const entry = new ZipPassThrough(index + 1 + "-" + result.name);
        zip.add(entry);
        const file = result.file;
        for (let offset = 0; offset < file.size; offset += chunk) {
          const part = await file.slice(offset, offset + chunk).arrayBuffer();
          controller.signal.throwIfAborted();
          entry.push(new Uint8Array(part), offset + chunk >= file.size);
        }
      }
      zip.end();
      download(new Blob(parts, { type: "application/zip" }), "DoEver-压缩.zip");
    } catch {
      notify("打包失败，请逐张下载");
    } finally {
      setPacking(false);
    }
  }

  return (
    <section
      className="compress-workbench"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        add(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="cp-import">
        <input
          type="file"
          multiple
          hidden
          accept={imageAccept}
          ref={input}
          onChange={(e) => {
            add(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <div>
          <button
            className="primary"
            disabled={packing || files.length >= batchSize}
            onClick={() => input.current?.click()}
          >
            <ImagePlus size={20} /> {files.length ? "添加图片" : "选择图片"}
          </button>
          {files.length > 0 && (
            <button
              disabled={packing}
              onClick={() => {
                setFiles([]);
                select(0);
                notify("");
              }}
            >
              清空
            </button>
          )}
        </div>
        <p>
          JPG、PNG、WebP · 每张 ≤ 25 MiB · <span>最多 10 张</span>
        </p>
      </div>
      <Comparison
        file={current}
        preview={
          current === sample ||
          !!batch?.rows[batch.job.files.indexOf(current)]?.result
        }
        row={row}
        title={files.length ? current?.name : "示例照片"}
        pending={
          invalid
            ? "请检查体积上限"
            : current
              ? "正在压缩…"
              : sampleError
                ? "示例加载失败，请选择图片"
                : "正在读取示例…"
        }
      />
      <fieldset className="cp-settings" disabled={packing}>
        <div className="cp-tabs">
          <button aria-pressed={target} onClick={() => setTarget(true)}>
            按体积
          </button>
          <button aria-pressed={!target} onClick={() => setTarget(false)}>
            按画质
          </button>
        </div>
        {target ? (
          <>
            <label>
              每张上限
              <span className="cp-value field-shell">
                <input
                  inputMode="numeric"
                  type="text"
                  value={kb}
                  onChange={(e) => setKB(e.target.value)}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? "cp-error" : undefined}
                />
                KB
              </span>
            </label>
            {invalid && (
              <p id="cp-error" role="alert">
                请输入 1–20480 之间的整数 KB
              </p>
            )}
            <div className="cp-presets">
              {[50, 100, 200, 500].map((n) => (
                <button
                  key={n}
                  aria-pressed={+kb === n}
                  onClick={() => setKB(String(n))}
                >
                  {n} KB
                </button>
              ))}
            </div>
          </>
        ) : (
          <label>
            输出画质
            <span className="cp-value field-shell">
              {quality}
              <small>/ 100</small>
            </span>
            <input
              type="range"
              value={quality}
              min={1}
              max={100}
              onChange={(e) => setQuality(+e.target.value)}
            />
          </label>
        )}
        <div className="cp-edge">
          长边上限
          <ToolSelect
            label="长边上限"
            value={String(maxEdge)}
            onChange={(value) => setEdge(Number(value))}
            options={[4096, 2560, 1920, 1280, 800].map((edge) => ({
              value: String(edge),
              label: `${edge} px`,
            }))}
          />
        </div>
        <p>JPG 白底{target ? " · 体积超限时自动缩小尺寸" : " · 等比缩放"}</p>
        {result && result.file.size > current.size && (
          <p role="status">
            成品比原图大，可降低{target ? "体积上限" : "画质"}。
          </p>
        )}
        <button
          className="cp-save"
          disabled={!result || packing}
          onClick={() => result && download(result.file, result.name)}
        >
          <Download size={20} />{" "}
          {files.length ? "下载当前图片" : "下载示例图片"}
        </button>
        <p className="cp-local">
          <LockKeyhole size={14} />
          仅在本机处理
        </p>
      </fieldset>
      {notice && (
        <p className="cp-message" role="alert">
          {notice}
        </p>
      )}
      {files.length > 0 && (
        <section className="cp-list" aria-label="压缩队列">
          <div className="line">
            <strong role="status">
              {ready} / {files.length} 张已完成
            </strong>
            {files.length > 1 && (
              <button
                className="primary"
                disabled={packing || !ready || !finished}
                onClick={saveAll}
                aria-busy={packing}
              >
                <Archive size={18} />
                {packing ? "打包中…" : "打包下载 " + ready + " 张"}
              </button>
            )}
          </div>
          {files.map((file, i) => {
            const output = rows[i]?.result;
            return (
              <div key={i} className="cp-item">
                <button aria-pressed={idx === i} onClick={() => select(i)}>
                  <span title={file.name}>
                    {i + 1}. {file.name}
                  </span>
                  <span>
                    {output
                      ? formatBytes(file.size) +
                        " → " +
                        formatBytes(output.file.size)
                      : rows[i]?.error || (invalid ? "等待调整" : "处理中…")}
                  </span>
                </button>
                <button
                  title="下载"
                  aria-label={"下载第 " + (i + 1) + " 张"}
                  disabled={!output || packing}
                  onClick={() => output && download(output.file, output.name)}
                >
                  <Download size={18} />
                </button>
                <button
                  title="移除"
                  aria-label={"移除第 " + (i + 1) + " 张"}
                  disabled={packing}
                  onClick={() => {
                    setFiles(files.filter((_, j) => i !== j));
                    select(
                      idx > i
                        ? idx - 1
                        : Math.max(0, Math.min(idx, files.length - 2)),
                    );
                    notify("");
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            );
          })}
        </section>
      )}
    </section>
  );
}
