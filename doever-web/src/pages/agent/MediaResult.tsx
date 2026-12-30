import { useEffect, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import type { AgentWork } from "@/types";
import { agentRequest } from "@/utils/request";
import { GenerationProgress } from "./Controls";
import { CompressWork } from "./CompressWork";
import { catalog, generationLabel } from "./data";
import { workStatus } from "./generation";
import "./media-result.css";

type ResultProps = {
  work: AgentWork;
  code: string;
  busy: boolean;
  expired?: boolean;
  onPreview?: () => void;
  onDownload: () => void;
  onRetry: () => void;
  library?: boolean;
};

export function InlineMedia({
  work: { id, kind, prompt },
  code,
  onPreview,
  thumbnail,
}: Pick<ResultProps, "work" | "code" | "onPreview"> & { thumbnail?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loadedAt = useRef(0);
  const resume = useRef({ time: 0, playing: false });

  useEffect(() => {
    let disposed = false;
    async function load() {
      try {
        const source = await agentRequest<string>(
          "/works/" + id + "?download=false",
          code,
        );
        if (!disposed) {
          loadedAt.current = Date.now();
          setUrl(source);
        }
      } catch {
        if (!disposed) setFailed(true);
      }
    }
    // 只为会话或资产库中即将可见的作品签发短期地址。
    const observer = new IntersectionObserver(
      (entries) => {
        if (disposed || !entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: "300px" },
    );
    observer.observe(container.current!);
    return () => {
      disposed = true;
      observer.disconnect();
    };
  }, [code, id, attempt]);

  function reload() {
    setFailed(false);
    setUrl("");
    setAttempt((count) => count + 1);
  }

  function unavailable() {
    // 暂停较久后拖动视频可能需要新的签名；新地址也失败时交给用户重试。
    if (Date.now() - loadedAt.current > 9 * 60_000) reload();
    else setFailed(true);
  }

  const image = (
    <img
      src={url}
      alt={prompt}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={unavailable}
    />
  );
  return (
    <div className="media-source" ref={container}>
      {failed ? (
        <div className="media-problem" role="status">
          {thumbnail ? "缩略图加载失败" : "作品加载失败"}
          {!thumbnail && <button onClick={reload}>重新加载</button>}
        </div>
      ) : !url ? (
        <small role="status">正在加载作品…</small>
      ) : kind === "image" ? (
        onPreview ? (
          <button
            className="media-zoom"
            onClick={onPreview}
            aria-label="查看大图"
          >
            {image}
          </button>
        ) : (
          image
        )
      ) : thumbnail ? (
        <video
          muted
          playsInline
          preload="metadata"
          src={url + "#t=0.1"}
          onError={unavailable}
        />
      ) : (
        <video
          controls
          playsInline
          preload="metadata"
          aria-label={prompt}
          src={url}
          onError={unavailable}
          onTimeUpdate={({ currentTarget }) => {
            if (!currentTarget.error)
              resume.current.time = currentTarget.currentTime;
          }}
          onPlay={() => {
            resume.current.playing = true;
          }}
          onPause={({ currentTarget }) => {
            if (!currentTarget.error) resume.current.playing = false;
          }}
          onLoadedMetadata={({ currentTarget }) => {
            if (resume.current.time > 0)
              currentTarget.currentTime = resume.current.time;
            if (resume.current.playing)
              void currentTarget.play().catch(() => {});
          }}
        />
      )}
    </div>
  );
}

const legacyRatios: Record<string, string> = {
  wide: "16:9",
  square: "1:1",
  portrait: "9:16",
  auto: "自动",
};

export function MediaResult({
  work,
  code,
  busy,
  expired,
  onPreview,
  onDownload,
  onRetry,
  library = false,
}: ResultProps) {
  const [now, setNow] = useState(Date.now);
  const expiry = work.expires ? Date.parse(work.expires) : 0;
  const status = workStatus(work, now);
  const gone = status === "expired";
  const ready = status === "ready";
  const failed = status === "failed";
  const days = Math.ceil((expiry - now) / 86400000);
  useEffect(() => {
    if (!ready || !expiry) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(86400000, expiry - now),
    );
    return () => clearTimeout(timer);
  }, [ready, expiry, now]);

  const ratio = legacyRatios[work.ratio] ?? work.ratio;
  const [width, height] = ratio.split(":").map(Number);
  const aspect =
    work.aspect || width / height || (work.kind === "video" ? 16 / 9 : 1);
  const metadata = [
    catalog.find((m) => m.id === work.model)?.name ?? work.model,
    ratio,
    work.resolution,
    work.duration && work.duration + "s",
    work.background === "transparent" && "透明背景",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="media-result">
      {gone || failed ? (
        <strong role="status">
          {gone ? "文件已过期" : generationLabel(work)}
        </strong>
      ) : (
        <div
          className="media-frame"
          style={{
            aspectRatio: aspect,
            width: library
              ? "100%"
              : `min(100%, 680px, max(224px, clamp(320px, 54dvh, 560px) * ${aspect}))`,
          }}
        >
          {ready ? (
            <InlineMedia work={work} code={code} onPreview={onPreview} />
          ) : (
            <GenerationProgress work={work} />
          )}
        </div>
      )}
      {library && <p>{work.prompt}</p>}
      <small className="media-caption">
        {metadata}
        {ready &&
          work.expires &&
          (days <= 7 ? (
            <span>剩余 {days} 天</span>
          ) : (
            library && <span>{new Date(expiry).toLocaleDateString()} 到期</span>
          ))}
      </small>
      {(ready || ((gone || failed) && !expired)) && (
        <div className="media-actions">
          {ready && (
            <>
              <button disabled={busy} onClick={onDownload}>
                <Download size={16} />
                下载
              </button>
              {work.kind === "image" && (
                <CompressWork id={work.id} code={code} disabled={busy} />
              )}
            </>
          )}
          {!expired && !work.materialsExpired && !(gone && work.reference) && (
            <button disabled={busy} onClick={onRetry}>
              <RotateCcw size={16} />
              {failed ? "重试" : "重新生成"}
            </button>
          )}
        </div>
      )}
      {(work.materialsExpired || (gone && work.reference)) && (
        <small>原素材已过期，请重新上传</small>
      )}
    </article>
  );
}
