import { useRef, useState, useEffect } from "react";
import {
  ArrowLeftRight,
  ImagePlus,
  RefreshCw,
  X,
  SlidersHorizontal,
  Scan,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import type {
  AgentModel,
  MediaKind,
  GenerationFiles,
  GenerationSettings,
} from "@/types";
import { compatibleFiles, generationOptions } from "./generation";

function readSettings(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") ?? {};
  } catch {
    return {};
  }
}
export function useGeneration(
  models: AgentModel[],
  owner: string,
  kind: MediaKind,
) {
  const key = "doever.generation." + owner + "." + kind;
  const [settings, setSettings] = useState<Record<string, GenerationSettings>>(
    {},
  );
  const [files, setFiles] = useState<GenerationFiles>({});
  const config = generationOptions(
    models,
    kind,
    settings[key] ?? readSettings(key),
  );
  function change(value: Partial<GenerationSettings>) {
    const next = generationOptions(models, kind, {
      ...config?.value,
      ...value,
    });
    if (!next) return;
    setSettings({ ...settings, [key]: next.value });
    setFiles(compatibleFiles(next, files));
    try {
      localStorage.setItem(key, JSON.stringify(next.value));
    } catch {
      /* 仅在当前页面记忆 */
    }
  }
  return {
    config,
    kind,
    change,
    files: compatibleFiles(config, files),
    setFiles,
  };
}
type Props = { session: ReturnType<typeof useGeneration>; busy: boolean };

function Slot({
  label,
  file,
  onChange,
  disabled,
  preview,
  notify,
}: {
  label: string;
  file?: File;
  onChange: (file?: File) => void;
  disabled: boolean;
  preview: (url: string) => void;
  notify: (s: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const thumb = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file || !thumb.current) return;
    const url = URL.createObjectURL(file);
    thumb.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const choose = () => picker.current?.click();
  return (
    <div className="source-slot">
      <input
        type="file"
        ref={picker}
        hidden
        disabled={disabled}
        aria-label={label + "文件"}
        accept="image/jpeg,image/png"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (
            !["image/jpeg", "image/png"].includes(f.type) ||
            f.size > 5 * 1024 * 1024
          )
            return notify("请选择 5 MB 以内的 JPG 或 PNG 图片");
          try {
            const image = await createImageBitmap(f);
            const { width: w, height: h } = image;
            image.close();
            if (
              Math.min(w, h) < 360 ||
              Math.max(w, h) > 4096 ||
              w / h < 0.25 ||
              w / h > 4
            )
              return notify("宽高需在 360 至 4096 像素之间，比例为 1:4 至 4:1");
            if (!picker.current || picker.current.disabled) return;
            notify("");
            onChange(f);
          } catch {
            notify("图片无法读取，请换一张图片");
          }
        }}
      />
      {file ? (
        <>
          <button
            className="source-preview"
            disabled={disabled}
            onClick={() => preview(thumb.current!.src)}
            aria-label={"预览" + label}
          >
            <img ref={thumb} alt={label} />
          </button>
          <div>
            <strong>{label}</strong>
            <button
              disabled={disabled}
              onClick={choose}
              aria-label={"替换" + label}
              title={"替换" + label}
            >
              <RefreshCw size={13} />
              替换
            </button>
          </div>
          <button
            disabled={disabled}
            onClick={() => onChange()}
            title={"移除" + label}
            aria-label={"移除" + label}
          >
            <X size={16} />
          </button>
        </>
      ) : (
        <button
          disabled={disabled}
          className="source-add"
          aria-label={"上传" + label}
          onClick={choose}
        >
          <ImagePlus size={17} />
          {label}
        </button>
      )}
    </div>
  );
}
export function Sources({
  session,
  busy,
  preview,
  notify,
}: Props & { preview: (url: string) => void; notify: (s: string) => void }) {
  const { config, files, setFiles, kind } = session;
  const caps = config?.capability;
  if (!caps?.firstFrame && !caps?.reference) return null;
  return (
    <div className="media-sources">
      <Slot
        label={kind === "image" ? "参考图" : "首帧"}
        disabled={busy}
        preview={preview}
        notify={notify}
        file={files.reference}
        onChange={(reference) =>
          setFiles(reference ? { ...files, reference } : {})
        }
      />
      {caps.lastFrame && (
        <>
          <button
            className="frame-swap"
            disabled={busy || !files.lastFrame}
            title="交换首尾帧"
            aria-label="交换首尾帧"
            onClick={() =>
              setFiles({
                reference: files.lastFrame,
                lastFrame: files.reference,
              })
            }
          >
            <ArrowLeftRight size={16} />
          </button>
          <Slot
            label="尾帧"
            disabled={busy || !files.reference}
            preview={preview}
            notify={notify}
            file={files.lastFrame}
            onChange={(lastFrame) => setFiles({ ...files, lastFrame })}
          />
        </>
      )}
    </div>
  );
}
const backgroundNames: Record<string, string> = {
  auto: "自动",
  opaque: "普通背景",
  transparent: "透明背景",
};
function Ratio({ ratio }: { ratio: string }) {
  if (ratio === "auto") return <Scan size={18} />;
  const [w, h] = ratio.split(":").map(Number);
  const scale = 19 / Math.max(w, h);
  return <i aria-hidden style={{ width: w * scale, height: h * scale }} />;
}
export function GenerationControls({ session, busy }: Props) {
  const { kind, config, change } = session;
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    el.popover = "auto";
    function position() {
      if (!el || !el.matches(":popover-open") || !trigger.current) return;
      const r = trigger.current.getBoundingClientRect();
      const v = window.visualViewport;
      const left = v?.offsetLeft ?? 0,
        top = v?.offsetTop ?? 0;
      const width = v?.width ?? innerWidth,
        height = v?.height ?? innerHeight;
      el.style.maxHeight = height - 24 + "px";
      el.style.left =
        Math.max(
          left + 10,
          Math.min(
            r.right - el.offsetWidth,
            left + width - el.offsetWidth - 10,
          ),
        ) + "px";
      el.style.top =
        Math.max(
          top + 10,
          Math.min(
            r.top - el.offsetHeight - 8,
            top + height - el.offsetHeight - 10,
          ),
        ) + "px";
    }
    const observer = new ResizeObserver(position);
    observer.observe(el);
    el.addEventListener("toggle", position);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      observer.disconnect();
      el.removeEventListener("toggle", position);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [config?.value.model]);
  if (!config) return null;
  const { value, capability: c, available } = config;
  const label = kind === "image" ? "图片模型" : "视频模型";
  const time = value.duration;
  return (
    <div className="media-controls">
      <ToolSelect
        label={label}
        value={value.model}
        options={available.map((m) => ({
          value: m.id,
          label: m.name,
          description: m.capability?.lastFrame
            ? "首尾帧"
            : m.capability?.reference
              ? "支持参考图"
              : undefined,
        }))}
        onChange={(model) => change({ model })}
        disabled={busy}
      />
      <button
        ref={trigger}
        type="button"
        className="media-settings"
        aria-label="生成设置"
        title="生成设置"
        disabled={busy}
        onClick={() => panel.current?.togglePopover()}
      >
        <Ratio ratio={value.ratio} />
        {value.ratio === "auto"
          ? kind === "video"
            ? "随首帧"
            : "自动"
          : value.ratio}
        <em>·</em>
        {value.resolution}
        {time ? (
          <>
            <em>·</em>
            {time}s
          </>
        ) : value.background && value.background !== "auto" ? (
          <>
            <em>·</em>
            {backgroundNames[value.background]}
          </>
        ) : null}
        <SlidersHorizontal size={15} />
      </button>
      <div
        ref={panel}
        role="dialog"
        aria-label="画面设置"
        className="media-panel"
      >
        <div className="media-heading">
          画面比例
          <button
            aria-label="关闭生成设置"
            onClick={() => panel.current?.hidePopover()}
          >
            <X size={16} />
          </button>
        </div>
        {c.ratios.length === 1 ? (
          <small>沿用首帧比例</small>
        ) : (
          <div className="media-ratios">
            {c.ratios.map((r) => (
              <button
                key={r}
                aria-pressed={value.ratio === r}
                onClick={() => change({ ratio: r })}
              >
                <Ratio ratio={r} />
                {r === "auto" ? "自动" : r}
              </button>
            ))}
          </div>
        )}
        <div className="media-heading">分辨率</div>
        <div className="media-grid">
          {c.resolutions.map((r) => (
            <button
              key={r}
              aria-pressed={value.resolution === r}
              onClick={() => change({ resolution: r })}
            >
              {r}
              {kind === "video" && r === "1K" ? " · 1080P" : ""}
            </button>
          ))}
        </div>
        {time ? (
          <>
            <div className="media-heading">
              视频时长<output>{time} 秒</output>
            </div>
            <div className="media-duration">
              {c.durations[0]}s
              <input
                type="range"
                aria-label="视频时长"
                min={0}
                max={c.durations.length - 1}
                value={c.durations.indexOf(time)}
                aria-valuetext={time + " 秒"}
                onChange={(e) =>
                  change({ duration: c.durations[e.target.valueAsNumber] })
                }
              />
              {c.durations.at(-1)}s
            </div>
          </>
        ) : (
          c.backgrounds.length > 0 && (
            <>
              <div className="media-heading">背景</div>
              <div className="media-grid">
                {c.backgrounds.map((b) => (
                  <button
                    key={b}
                    aria-pressed={value.background === b}
                    onClick={() => change({ background: b })}
                  >
                    {backgroundNames[b]}
                  </button>
                ))}
              </div>
              {value.background === "transparent" && (
                <small>生成后自动去除纯色底，适合轮廓清晰的主体。</small>
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}
