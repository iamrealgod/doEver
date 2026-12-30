import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  Image,
  LoaderCircle,
  Play,
  Video,
  X,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import type { AgentWork, MediaKind } from "@/types";
import { generationLabel } from "./data";
import { libraryGroups, workStatus } from "./generation";
import { InlineMedia, MediaResult } from "./MediaResult";
import "./asset-library.css";

const statuses = [
  { value: "all", label: "全部状态" },
  { value: "ready", label: "已完成" },
  { value: "pending", label: "生成中" },
  { value: "failed", label: "生成失败" },
  { value: "expired", label: "已过期" },
];
const periods = [
  { value: "all", label: "全部时间" },
  { value: "today", label: "今天" },
  { value: "7", label: "近 7 天" },
  { value: "30", label: "近 30 天" },
];
const orders = [
  { value: "newest", label: "最新优先" },
  { value: "oldest", label: "最早优先" },
];

function AssetTile({
  work,
  code,
  now,
  onOpen,
}: {
  work: AgentWork;
  code: string;
  now: number;
  onOpen: () => void;
}) {
  const status = workStatus(work, now);
  const video = work.kind === "video";
  const days = work.expires
    ? Math.ceil((Date.parse(work.expires) - now) / 86400000)
    : 0;
  const label = status === "expired" ? "文件已过期" : generationLabel(work);
  return (
    <div className="asset-tile">
      {status === "ready" ? (
        <>
          <InlineMedia thumbnail work={work} code={code} />
          {video && (
            <span className="asset-play">
              <Play size={12} fill="currentColor" />
              {work.duration && work.duration + "s"}
            </span>
          )}
          {days > 0 && days <= 7 && (
            <span className="asset-expiry">剩余 {days} 天</span>
          )}
        </>
      ) : (
        <div className="asset-status" role="status">
          {status === "failed" ? (
            <CircleAlert />
          ) : status === "expired" ? (
            <Clock />
          ) : (
            <LoaderCircle className="asset-loading" />
          )}
          {label}
          <small>{work.prompt}</small>
        </div>
      )}
      <button
        className="asset-open"
        aria-label={`预览${video ? "视频" : "图片"}，${label}，${work.prompt}`}
        onClick={onOpen}
      >
        {status === "ready" && <span>{work.prompt}</span>}
      </button>
    </div>
  );
}

export function AssetLibrary({
  works,
  code,
  busy,
  expired,
  notice,
  onLogin,
  onCreate,
  onDownload,
  onRetry,
}: {
  works: AgentWork[];
  code: string;
  busy: boolean;
  expired?: boolean;
  notice: string;
  onLogin: () => void;
  onCreate: (kind: MediaKind) => void;
  onDownload: (work: AgentWork) => void;
  onRetry: (work: AgentWork) => void;
}) {
  const images = works.filter((work) => work.kind === "image").length;
  const [kind, setKind] = useState<MediaKind>(
    images || !works.length ? "image" : "video",
  );
  const [status, setStatus] = useState("all");
  const [period, setPeriod] = useState("all");
  const [order, setOrder] = useState("newest");
  const [now, setNow] = useState(Date.now);
  const [selected, setSelected] = useState<string>();
  const history = useRef<HTMLDivElement>(null);
  const groups = libraryGroups(works, kind, status, period, order, now);
  const visible = groups.flatMap((group) => group.works);
  const current = works.find((work) => work.id === selected);
  const index = visible.findIndex((work) => work.id === selected);
  const filtered = status !== "all" || period !== "all";
  const name = kind === "image" ? "图片" : "视频";
  const alert = notice && <div role="alert">{notice}</div>;

  useLayoutEffect(() => {
    if (history.current) history.current.scrollTop = 0;
  }, [kind, status, period, order]);

  useEffect(() => {
    // 在本地跨日或文件到期时刷新筛选结果。
    let next = new Date(now).setHours(24, 0, 0, 0);
    for (const work of works) {
      const expiry = work.expires && Date.parse(work.expires);
      if (expiry && expiry > now) next = Math.min(next, expiry);
    }
    const timer = setTimeout(() => setNow(Date.now()), next - Date.now());
    return () => clearTimeout(timer);
  }, [works, now]);

  return (
    <>
      <div className="asset-toolbar">
        <div className="asset-tabs" role="group" aria-label="作品类型">
          <button
            aria-pressed={kind === "image"}
            onClick={() => setKind("image")}
          >
            图片{code && <span>{images}</span>}
          </button>
          <button
            aria-pressed={kind === "video"}
            onClick={() => setKind("video")}
          >
            视频{code && <span>{works.length - images}</span>}
          </button>
        </div>
        {!!works.length && (
          <div className="asset-filters">
            <ToolSelect
              label="筛选状态"
              options={statuses}
              value={status}
              onChange={setStatus}
            />
            <ToolSelect
              label="时间"
              options={periods}
              value={period}
              onChange={setPeriod}
            />
            <ToolSelect
              label="排序"
              options={orders}
              value={order}
              onChange={setOrder}
            />
          </div>
        )}
      </div>
      {!current && alert}
      {groups.length ? (
        <div
          className="asset-history"
          ref={history}
          aria-label="生成历史"
          role="region"
        >
          {groups.map((group) => (
            <section key={group.label}>
              <h3>{group.label}</h3>
              <div className="asset-grid">
                {group.works.map((work) => (
                  <AssetTile
                    key={work.id}
                    work={work}
                    code={code}
                    now={now}
                    onOpen={() => setSelected(work.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="asset-empty">
          {kind === "image" ? <Image /> : <Video />}
          {!code ? (
            <>
              <p>登录后查看你的{name}</p>
              <button className="solid" disabled={busy} onClick={onLogin}>
                输入访问码
              </button>
            </>
          ) : filtered ? (
            <>
              <p>没有符合条件的{name}</p>
              <button
                onClick={() => {
                  setPeriod("all");
                  setStatus("all");
                }}
              >
                清除筛选
              </button>
            </>
          ) : (
            <>
              <p>还没有生成过{name}</p>
              {!expired && (
                <button
                  className="solid"
                  disabled={busy}
                  onClick={() => onCreate(kind)}
                >
                  生成{name}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {current && (
        <dialog
          className="asset-preview"
          aria-label="预览作品"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
          onClick={(e) => {
            if (busy || e.target !== e.currentTarget) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            if (
              e.clientX < bounds.left ||
              e.clientX > bounds.right ||
              e.clientY < bounds.top ||
              e.clientY > bounds.bottom
            )
              e.currentTarget.close();
          }}
          onClose={() => setSelected(undefined)}
        >
          <header>
            <h2>预览{name}</h2>
            <div>
              {index >= 0 && visible.length > 1 && (
                <>
                  <button
                    aria-label="上一个作品"
                    disabled={busy || !index}
                    onClick={() => setSelected(visible[index - 1].id)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <small>
                    {index + 1} / {visible.length}
                  </small>
                  <button
                    aria-label="下一个作品"
                    disabled={busy || index === visible.length - 1}
                    onClick={() => setSelected(visible[index + 1].id)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
              <button
                aria-label="关闭预览"
                disabled={busy}
                onClick={(e) => e.currentTarget.closest("dialog")?.close()}
              >
                <X size={18} />
              </button>
            </div>
          </header>
          {alert}
          <MediaResult
            key={current.id}
            library
            work={current}
            code={code}
            busy={busy}
            expired={expired}
            onDownload={() => onDownload(current)}
            onRetry={() => onRetry(current)}
          />
        </dialog>
      )}
    </>
  );
}
