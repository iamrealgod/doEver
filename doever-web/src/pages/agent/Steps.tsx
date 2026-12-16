import { lazy, Suspense, useState } from "react";
import { createPortal } from "react-dom";
import { AudioLines, X } from "lucide-react";
import type { AgentStep } from "@/types";
import { encode, paint } from "@/utils/qr";
import { remix } from "@/utils/color";
import { convert } from "@/utils/units";
import { Copy } from "@/components/Copy";
import "./steps.css";

const Voice = lazy(() => import("@/pages/tools/voice"));

function VoiceAction({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button disabled={!text.trim()} onClick={() => setOpen(true)}>
        <AudioLines size={16} /> 选择音色与朗读
      </button>
      {open &&
        createPortal(
          <dialog
            className="studio agent-voice"
            ref={(el) => {
              if (el && !el.open) el.showModal();
            }}
            aria-label="文字转语音"
            onClose={() => setOpen(false)}
          >
            <header className="line">
              <strong>文字转语音</strong>
              <button
                aria-label="关闭朗读"
                title="关闭朗读"
                onClick={() => setOpen(false)}
              >
                <X size={18} />
              </button>
            </header>
            <Suspense fallback="加载中…">
              <Voice initialText={text} />
            </Suspense>
          </dialog>,
          document.body,
        )}
    </>
  );
}

const paths: Record<string, string> = {
  convert: "convert",
  palette: "palette",
  qr: "qr",
  voice: "voice",
  time: "time",
};
function localTime(zone: string) {
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: zone,
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date());
  } catch {
    return "请输入有效时区，如 Asia/Shanghai";
  }
}
function Card({ step }: { step: AgentStep }) {
  const { kind, label } = step;
  const [value, set] = useState(step.value);
  const units = kind === "convert" ? convert(value, "cm") : undefined;
  const colors =
    kind === "palette"
      ? value
          .split(",")
          .map((x) => x.trim())
          .filter((x) => /^#[a-f0-9]{6}$/i.test(x))
      : [];
  const qr = kind === "qr" ? encode(0, value, "") : undefined;
  const result =
    kind === "time"
      ? localTime(value)
      : units
        ? units.rows.map((r) => r.result + " " + r.id).join(" · ")
        : value;
  return (
    <section className="action-card">
      <strong>{label}</strong>
      <input
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {kind === "time" && <p>{result}</p>}
      {units && <p>{units.error || result}</p>}
      {colors.map((c, i) => (
        <span key={i} style={{ background: c }} title={c} />
      ))}
      {kind === "palette" && (
        <button onClick={() => set(remix().join(","))}>换一组</button>
      )}
      {qr &&
        (qr.error || (
          <canvas
            width={1200}
            height={1200}
            ref={(c) => {
              const ctx = c?.getContext("2d");
              if (ctx) paint(ctx, qr, "#101010");
            }}
          />
        ))}
      {qr?.dots && (
        <button
          onClick={(e) => {
            const link = document.createElement("a");
            link.download = "DoEver.png";
            link.href = e.currentTarget
              .parentElement!.querySelector("canvas")!
              .toDataURL();
            link.click();
          }}
        >
          下载 PNG
        </button>
      )}
      {kind === "voice" && <VoiceAction text={value} />}
      <Copy text={result} />
      {kind !== "voice" && (
        <a href={"/" + paths[kind] + "/"} target="_blank" rel="noreferrer">
          打开完整工具 ↗
        </a>
      )}
    </section>
  );
}
export function Steps({
  steps,
  active = false,
}: {
  steps: AgentStep[];
  active?: boolean;
}) {
  const rows = steps.filter((s) => s.kind === "run");
  const last = steps.at(-1);
  if (!steps.length) return null;
  return (
    <div className="agent-steps">
      {active && last?.kind === "run" && <div role="status">{last.label}…</div>}
      {rows.length > 0 && (
        <details>
          <summary>{rows.length} 个执行步骤</summary>
          {rows.map((s, i) => (
            <div key={i}>
              {i + 1}. {s.label}
            </div>
          ))}
        </details>
      )}
      {steps.map((s, i) =>
        s.kind === "result" ? (
          <p key={i}>
            {s.label} <Copy text={s.label} />
          </p>
        ) : s.kind === "error" ? (
          <div key={i} role="alert">
            {s.label}
          </div>
        ) : s.kind === "source" && /^https?:\/\//i.test(s.value) ? (
          <a key={i} href={s.value} rel="noreferrer" target="_blank">
            {s.label} ↗
          </a>
        ) : Object.hasOwn(paths, s.kind) ? (
          <Card key={i} step={s} />
        ) : null,
      )}
    </div>
  );
}
