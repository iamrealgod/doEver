import { useEffect, useRef, useState } from "react";
import type {
  AgentKind,
  AgentPickerProps,
  AgentState,
  AgentWork,
} from "@/types";
import { Icon } from "./Art";
import { kinds, workProgress } from "./data";

const hints: Record<string, string> = {
  deepseek: "推理、编程与复杂问题",
  "qwen-plus": "长文写作与综合分析",
  "qwen-flash": "快速问答与轻量任务",
  "qwen-image-2.0-pro": "精细画面与中文排版",
  "wan2.6-t2i": "风格探索与场景创作",
  "wan2.6-t2v": "5 秒视频 · 720P",
  local: "直连本机，记录默认只在浏览器",
  ollama: "由站主提供的本地模型",
};
export function Emblem({ id }: { id: string }) {
  const family = id.split("-")[0].split("2")[0];
  return (
    <i className={"emblem " + family}>
      {family === "local" || family === "ollama" ? (
        <Icon name="device" />
      ) : (
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        >
          {family === "deepseek" ? (
            <path
              d="M3 14Q7 20 12 15T21 10Q18 19 12 20T3 14ZM3 10Q7 16 12 10T21 5Q14 1 9 6T3 10Z"
              fill="currentColor"
              stroke="none"
            />
          ) : family === "qwen" ? (
            <>
              {[0, 120, 240].map((a) => (
                <path
                  key={a}
                  d="M12 12L7 4l9 1 5 8-9-1"
                  transform={"rotate(" + a + " 12 12)"}
                />
              ))}
            </>
          ) : (
            <path d="M2 12l5-7 5 14 5-14 5 7" />
          )}
        </svg>
      )}
    </i>
  );
}
export function ModelPicker({
  models,
  value,
  label,
  disabled,
  onSelect,
  thinking,
  toggle,
  localName,
  hostName,
  configure,
}: AgentPickerProps) {
  const trigger = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDialogElement>(null);
  const current = models.find((m) => m.id === value);
  const [shown, setShown] = useState(false);
  function show() {
    const d = box.current!,
      r = trigger.current!.getBoundingClientRect();
    d.showModal();
    const x = Math.max(
      12,
      Math.min(innerWidth - d.offsetWidth - 12, r.right - d.offsetWidth),
    );
    const above = r.top > innerHeight - r.bottom;
    d.style.left = x + "px";
    d.style.top =
      Math.max(
        10,
        Math.min(
          innerHeight - d.offsetHeight - 10,
          above ? r.top - d.offsetHeight - 10 : r.bottom + 10,
        ),
      ) + "px";
    d.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({
      preventScroll: true,
    });
    setShown(true);
  }
  const close = () => box.current?.close();
  const name = (id: string, display: string) =>
    id === "local" && localName ? localName : display;
  return (
    <div className="picker">
      <button
        type="button"
        ref={trigger}
        className="model-trigger"
        onClick={show}
        disabled={disabled}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={shown}
      >
        <Emblem id={value} />
        <b>{current ? name(value, current.name) : "选择模型"}</b>
        {thinking && <em>思考</em>}
        <Icon name="down" />
      </button>
      <dialog
        ref={box}
        className="model-sheet"
        aria-label={label}
        onCancel={(e) => {
          e.stopPropagation();
          e.preventDefault();
          close();
        }}
        onClose={() => setShown(false)}
        onClick={(e) => {
          if (e.target === box.current) close();
        }}
        onKeyDown={(e) => {
          if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
          e.preventDefault();
          const options = Array.from(
            box.current!.querySelectorAll<HTMLButtonElement>(
              '[role="radio"]:enabled',
            ),
          );
          if (options.length)
            options[
              (options.indexOf(document.activeElement as HTMLButtonElement) +
                (e.key === "ArrowUp" ? -1 : 1) +
                options.length) %
                options.length
            ].focus();
        }}
      >
        <div className="picker-body">
          <div className="menu-title">
            {label}
            <button type="button" aria-label="关闭模型选择" onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <div className="model-options" role="radiogroup" aria-label={label}>
            {models.map((m) => (
              <button
                type="button"
                role="radio"
                aria-checked={value === m.id}
                className="model-option"
                disabled={!m.ready}
                key={m.id}
                onClick={() => {
                  close();
                  onSelect(m.id);
                }}
              >
                <Emblem id={m.id} />
                <span>
                  <b>{name(m.id, m.name)}</b>
                  <small>
                    {!m.ready
                      ? "暂不可用"
                      : m.id === "ollama" && hostName
                        ? hostName
                        : (hints[m.id] ?? "自定义对话模型")}
                  </small>
                </span>
                {m.id === value && <Icon name="check" />}
              </button>
            ))}
            {!models.length && <p>没有已授权的模型</p>}
          </div>
          {toggle && (
            <button
              type="button"
              className="think-row"
              role="switch"
              aria-checked={!!thinking}
              onClick={toggle}
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                stroke="currentColor"
                strokeWidth="1.7"
                fill="none"
              >
                {[0, 60, 120].map((a) => (
                  <ellipse
                    key={a}
                    cx="12"
                    cy="12"
                    rx="10"
                    ry="4"
                    transform={"rotate(" + a + " 12 12)"}
                  />
                ))}
              </svg>
              深度思考
              <i />
            </button>
          )}
          {configure && (
            <button
              className="configure"
              type="button"
              onClick={() => {
                close();
                configure();
              }}
            >
              <Icon name="gear" />
              配置本机模型
              <Icon name="right" />
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}

export function Space({ data }: { data: AgentState }) {
  const { user, usage } = data;
  return (
    <div className="space-summary">
      <div className="identity">
        <div className="avatar">{Array.from(user.name)[0]}</div>
        <div>
          <h3>{user.name}</h3>
          <small>
            {user.expired
              ? "访问码已过期"
              : user.expires
                ? "有效期至 " + user.expires
                : "长期有效"}
          </small>
        </div>
        <span>{user.expired ? "只读" : "已验证"}</span>
      </div>
      <div className="quota-title">
        <b>今日用量</b>
        <small>北京时间 00:00 重置</small>
      </div>
      {(Object.keys(kinds) as AgentKind[]).map((k) => {
        const used = usage[k] ?? 0,
          total = user[k];
        return (
          <section key={k} className={"meter " + k}>
            <div>
              <Icon name={k} />
              {kinds[k]}
              <small>
                {user.unlimited ? (
                  <>
                    <b>{used}</b> / 不限额
                  </>
                ) : total ? (
                  <>
                    <b>{used}</b> / {total}{" "}
                    {k === "chat" ? "次" : k === "image" ? "张" : "条"}
                  </>
                ) : (
                  "未开放"
                )}
              </small>
            </div>
            {!user.unlimited && (
              <progress aria-label={kinds[k]} max={total || 1} value={used} />
            )}
          </section>
        );
      })}
    </div>
  );
}
export function GenerationProgress({ work }: { work: AgentWork }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const percent = workProgress(work, now);
  const title =
    work.status === "queued"
      ? "等待调度"
      : work.archiving
        ? "正在保存作品"
        : work.kind === "video"
          ? "正在生成视频"
          : "正在绘制图片";
  return (
    <div className="generation">
      <div>
        <Icon name={work.kind} />
        <b>{title}</b>
        <small>预计 {percent}%</small>
      </div>
      <progress value={percent} max={100} aria-label={title} />
      <small>可离开此页，稍后在资产库查看</small>
    </div>
  );
}

export function Copy({ text }: { text: string }) {
  const [label, setLabel] = useState("复制");
  useEffect(() => {
    if (label === "复制") return;
    const t = setTimeout(() => setLabel("复制"), 1600);
    return () => clearTimeout(t);
  }, [label]);
  return (
    <button
      className="copy-answer"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => setLabel("已复制"),
          () => setLabel("复制失败"),
        )
      }
    >
      <Icon name={label === "已复制" ? "check" : "copy"} />
      {label}
    </button>
  );
}
