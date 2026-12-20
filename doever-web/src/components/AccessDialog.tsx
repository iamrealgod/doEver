import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import { request } from "@/utils/request";

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLInputElement>("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog className="lb-dialog" ref={ref} aria-label={title} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="关闭" onClick={close}>
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

export function AccessDialog({
  title = "智能记账",
  connect,
  close,
}: {
  title?: string;
  connect: (code: string) => void;
  close: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const submit = async () => {
    const task = new AbortController();
    controller.current = task;
    setBusy(true);
    try {
      await request({
        url: "/tts/quota",
        signal: task.signal,
        headers: { "X-TTS-Code": code.trim() },
        silent: true,
      });
      if (!task.signal.aborted) connect(code.trim());
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog title={title} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          个人访问码
          <input
            type="password"
            autoComplete="off"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={busy}
          />
        </label>
        <p>
          与创作助手、云端朗读共用个人码，刷新后需重新输入。
          {title === "智能记账"
            ? "本次录音和智能输入会发往云端。"
            : "录音将发送至云端转写，照片和清单保存在本机。"}
          请勿提供敏感信息。
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={!code.trim() || busy}>
          {busy ? "连接中…" : "连接"}
        </button>
      </form>
    </Dialog>
  );
}
