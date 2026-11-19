import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Download,
  Grid2X2,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  ScanLine,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useImagePaste } from "@/hooks/useImagePaste";
import { fitQuality, formatBytes } from "@/utils/compress";
import { canvasBlob, decodeImage, imageAccept } from "@/utils/image";
import { download } from "@/utils/output";
import {
  customPhotoSize,
  defaultTolerance,
  fitPose,
  initialPose,
  paintPortrait,
  paintSheet,
  photoColors,
  photoLayout,
  photoSizes,
  sheetSize,
  type PhotoPose,
} from "@/utils/portrait";
import "./id-photo.css";

const sample = "/portfolio/id-sample.jpg";
const samplePose = { ...initialPose, y: 0.035 };

export default function IdPhoto() {
  const input = useRef<HTMLInputElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; pose: PhotoPose }>();
  const [source, setSource] = useState<{
    image: HTMLImageElement;
    name: string;
  }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preset, select] = useState(0);
  const [width, setWidth] = useState("295");
  const [height, setHeight] = useState("413");
  const [pose, move] = useState(initialPose);
  const [guides, showGuides] = useState(true);
  const [color, change] = useState("");
  const [tolerance, adjust] = useState(defaultTolerance);
  const [sheet, print] = useState(false);
  const [limit, setLimit] = useState("");
  const [result, setResult] = useState<{
    job: object;
    blob?: Blob;
    warning?: string;
    error?: string;
  }>();

  const [file, setFile] = useState<File>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const data = file
      ? Promise.resolve(file)
      : fetch(sample, { signal }).then((r) => r.blob());
    data
      .then(decodeImage)
      .then((image) => {
        if (signal.aborted) return;
        setSource({ image, name: file?.name ?? "" });
        move(file ? initialPose : samplePose);
        change("");
        adjust(defaultTolerance);
        print(false);
      })
      .catch((e: Error) => {
        if (!signal.aborted)
          setError(file ? e.message : "示例加载失败，可选择本机照片");
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [file]);
  function choose(files: File[]) {
    if (files.length !== 1) return setError("请每次选择一张正面照");
    replace(files[0]);
  }
  function replace(next?: File) {
    if (next === file) return;
    setError("");
    setLoading(true);
    setSource(undefined);
    setResult(undefined);
    setFile(next);
  }
  useImagePaste(choose);

  const size = useMemo(
    () => photoSizes[preset] ?? customPhotoSize(width, height),
    [preset, width, height],
  );
  const output = sheet ? sheetSize : size;
  const limitError =
    !sheet &&
    limit !== "" &&
    (!/^\d{2,3}$/.test(limit) || +limit < 10 || +limit > 500);
  const job = useMemo(
    () => ({ source, size, pose, sheet, color, tolerance, limit, limitError }),
    [source, size, pose, sheet, color, tolerance, limit, limitError],
  );
  const current = result?.job === job ? result : undefined;
  useEffect(() => {
    const canvas = view.current;
    if (!canvas || !source || !size || !output) return;
    let active = true;
    let timer: number;
    const frame = requestAnimationFrame(() => {
      try {
        const photo = sheet ? document.createElement("canvas") : canvas;
        photo.width = size.width;
        photo.height = size.height;
        const ctx = photo.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw Error("此浏览器无法创建画布");
        ctx.imageSmoothingQuality = "high";
        const ratio = paintPortrait(
          ctx,
          source.image,
          size,
          pose,
          color,
          tolerance,
        );
        if (sheet) {
          const sheetContext = canvas.getContext("2d");
          if (!sheetContext) throw Error("相纸加载失败，请重试");
          paintSheet(sheetContext, photo);
        }
        if (limitError) return;
        const warning =
          color && (ratio < 0.03 || ratio > 0.85)
            ? "底色识别范围异常，建议调节容差或保留原底"
            : "";
        // 拖动时只绘制预览，停下后再编码。只允许下载与当前设置匹配的结果。
        timer = window.setTimeout(async () => {
          try {
            const blob =
              !sheet && limit
                ? (
                    await fitQuality(+limit, (q) => {
                      if (!active) throw Error();
                      return canvasBlob(canvas, "image/jpeg", q / 100);
                    })
                  ).file
                : await canvasBlob(canvas);
            if (active) setResult({ job, blob, warning });
          } catch (e) {
            if (active) setResult({ job, error: (e as Error).message });
          }
        }, 150);
      } catch (e) {
        setResult({ job, error: (e as Error).message });
      }
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [
    job,
    source,
    size,
    output,
    pose,
    sheet,
    color,
    tolerance,
    limit,
    limitError,
  ]);

  function transform(next: PhotoPose) {
    if (source && size && !sheet) move(fitPose(source.image, size, next));
  }
  const count = size ? photoLayout(size).length : 0;
  const message =
    error ||
    (!size
      ? "宽高需为 100–1200 的整数像素，长边最多为短边的两倍"
      : limitError
        ? "体积上限为 10–500 的整数 KB，留空不限"
        : current?.error || current?.warning);
  const disabled = !size || !source || loading;
  const zoom = Math.round(pose.zoom * 100);
  const name = photoSizes[preset]?.name ?? "自定义";
  return (
    <section
      className="id-photo"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        choose(Array.from(e.dataTransfer.files));
      }}
    >
      <div className="id-editor">
        <div className="id-bar">
          <input
            type="file"
            hidden
            accept={imageAccept}
            ref={input}
            onChange={(e) => {
              if (e.target.files?.length) choose(Array.from(e.target.files));
              e.target.value = "";
            }}
          />
          <button className="primary" onClick={() => input.current?.click()}>
            <ImagePlus size={18} />
            {source?.name ? "更换照片" : "选择照片"}
          </button>
          <span title={source?.name}>
            {loading
              ? "读取中…"
              : source?.name || (source ? "示例人像" : "JPG / PNG / WebP")}
          </span>
          {file && (
            <button
              title="移除照片，恢复示例"
              aria-label="移除照片"
              onClick={() => replace()}
            >
              <X size={18} />
            </button>
          )}
          <div className="id-views">
            <button
              title="单张电子照"
              aria-pressed={!sheet}
              onClick={() => print(false)}
            >
              <UserRound size={16} />
              单张
            </button>
            <button
              title="六寸相纸排版"
              aria-pressed={sheet}
              onClick={() => print(true)}
            >
              <Grid2X2 size={16} />
              排版
            </button>
          </div>
        </div>
        <div className="id-board">
          {source && size && output ? (
            <div
              className="id-frame"
              style={{
                aspectRatio: output.width + " / " + output.height,
                width:
                  "min(100%, var(--frame-height) * " +
                  output.width / output.height +
                  ")",
              }}
            >
              <canvas
                ref={view}
                width={output.width}
                height={output.height}
                aria-label={
                  sheet ? "六寸相纸预览" : "证件照预览，可拖动或用方向键微调"
                }
                tabIndex={sheet ? -1 : 0}
                onKeyDown={(e) => {
                  if (
                    ![
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                    ].includes(e.key)
                  )
                    return;
                  e.preventDefault();
                  const step = e.shiftKey ? 10 : 1;
                  transform({
                    ...pose,
                    x:
                      pose.x +
                      ((Number(e.key === "ArrowRight") -
                        Number(e.key === "ArrowLeft")) *
                        step) /
                        size.width,
                    y:
                      pose.y +
                      ((Number(e.key === "ArrowDown") -
                        Number(e.key === "ArrowUp")) *
                        step) /
                        size.height,
                  });
                }}
                onPointerDown={(e) => {
                  if (!e.isPrimary || sheet || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = {
                    x: e.clientX,
                    y: e.clientY,
                    pose: fitPose(source.image, size, pose),
                  };
                }}
                onLostPointerCapture={() => {
                  drag.current = undefined;
                }}
                onPointerMove={(e) => {
                  const start = drag.current;
                  if (!start || !e.currentTarget.hasPointerCapture(e.pointerId))
                    return;
                  transform({
                    ...start.pose,
                    x:
                      start.pose.x +
                      (e.clientX - start.x) / e.currentTarget.clientWidth,
                    y:
                      start.pose.y +
                      (e.clientY - start.y) / e.currentTarget.clientHeight,
                  });
                }}
              />
              {!sheet && guides && (
                <div className="id-guides" aria-hidden="true">
                  <span>头顶</span>
                  <span>眼线</span>
                </div>
              )}
              <small>
                {output.width} × {output.height} px
              </small>
            </div>
          ) : loading ? (
            "正在准备照片…"
          ) : (
            "等待有效照片与尺寸"
          )}
        </div>
        {sheet ? (
          <div className="id-bar">
            <b>6 寸 · {count} 张</b>
            <span>15.24 × 10.16 cm</span>
            <button onClick={() => print(false)}>返回取景</button>
          </div>
        ) : (
          <div className="id-bar id-edit">
            <button
              title="构图辅助线"
              aria-label="构图辅助线"
              aria-pressed={guides}
              onClick={() => showGuides(!guides)}
            >
              <ScanLine size={19} />
            </button>
            <button
              title="顺时针旋转 90°"
              aria-label="旋转"
              disabled={disabled}
              onClick={() => transform({ ...initialPose, turn: pose.turn + 1 })}
            >
              <RotateCw size={18} />
            </button>
            <button
              title="重置构图"
              aria-label="重置构图"
              disabled={disabled}
              onClick={() => move(source?.name ? initialPose : samplePose)}
            >
              <RotateCcw size={18} />
            </button>
            <button
              title="缩小"
              aria-label="缩小"
              disabled={disabled || zoom <= 100}
              onClick={() => transform({ ...pose, zoom: pose.zoom - 0.1 })}
            >
              <Minus size={16} />
            </button>
            <input
              aria-label="缩放"
              type="range"
              min="100"
              max="400"
              value={zoom}
              disabled={disabled}
              onChange={(e) =>
                transform({ ...pose, zoom: +e.target.value / 100 })
              }
            />
            <button
              title="放大"
              aria-label="放大"
              disabled={disabled || zoom >= 400}
              onClick={() => transform({ ...pose, zoom: pose.zoom + 0.1 })}
            >
              <Plus size={16} />
            </button>
            <small>{zoom}%</small>
          </div>
        )}
      </div>

      <div className="id-settings">
        <div>
          <div className="line">
            <b>照片规格</b>
            <small>
              {photoSizes[preset] ? photoSizes[preset].mm + " mm" : "px"}
            </small>
          </div>
          <div className="id-sizes">
            {[...photoSizes.map((s) => s.name), "自定义"].map((label, i) => (
              <button
                key={label}
                aria-pressed={preset === i}
                onClick={() => {
                  if (preset === i) return;
                  select(i);
                  if (source && photoSizes[i])
                    move(fitPose(source.image, photoSizes[i], pose));
                }}
              >
                {label}
                <small>
                  {photoSizes[i]
                    ? photoSizes[i].width + " × " + photoSizes[i].height
                    : "输入像素"}
                </small>
              </button>
            ))}
          </div>
          {!photoSizes[preset] && (
            <div className="id-size-inputs">
              <input
                aria-label="宽度"
                placeholder="宽度"
                value={width}
                inputMode="numeric"
                maxLength={4}
                onChange={(e) => setWidth(e.target.value)}
              />
              ×
              <input
                aria-label="高度"
                placeholder="高度"
                value={height}
                inputMode="numeric"
                maxLength={4}
                onChange={(e) => setHeight(e.target.value)}
              />
              px
            </div>
          )}
        </div>
        <div>
          <div className="line">
            <b>照片底色</b>
            <p>适合纯色背景</p>
          </div>
          <div className="id-colors">
            {photoColors.map((s) => (
              <button
                key={s.name}
                aria-pressed={color === s.color}
                onClick={() => change(s.color)}
              >
                <i style={{ backgroundColor: s.color }}>
                  {color === s.color && <Check size={18} strokeWidth={3} />}
                </i>
                {s.name}
              </button>
            ))}
          </div>
          {color && (
            <label className="id-tolerance">
              容差
              <input
                type="range"
                min="5"
                max="100"
                value={tolerance}
                onChange={(e) => adjust(+e.target.value)}
              />
              <small>{tolerance}</small>
            </label>
          )}
        </div>
        <div className="id-export">
          <div className="line">
            <b>{sheet ? "冲印排版" : "体积上限"}</b>
            {sheet ? (
              <p>6 寸满幅 · 300 像素/英寸</p>
            ) : (
              <label>
                <input
                  aria-label="体积上限"
                  placeholder="不限"
                  value={limit}
                  inputMode="numeric"
                  maxLength={4}
                  onChange={(e) => setLimit(e.target.value)}
                />{" "}
                KB
              </label>
            )}
          </div>
          {message && <p role="alert">{message}</p>}
          <button
            className="primary"
            disabled={disabled || !current?.blob}
            onClick={() => {
              if (current?.blob && size)
                download(
                  current.blob,
                  "DoEver-" +
                    name +
                    "-" +
                    size.width +
                    "x" +
                    size.height +
                    (sheet ? "-6寸" : "") +
                    ".jpg",
                );
            }}
          >
            <Download size={18} />
            {sheet ? "下载排版" : "下载单张"} JPG
            <small>
              {current?.blob
                ? formatBytes(current.blob.size)
                : message
                  ? ""
                  : "处理中…"}
            </small>
          </button>
          <p className="id-privacy">
            <ShieldCheck size={15} /> 仅本机处理 · 照片不上传
          </p>
        </div>
      </div>
    </section>
  );
}
