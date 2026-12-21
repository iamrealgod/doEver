import { useEffect, useRef, useState } from "react";
import { Check, CornerLeftUp } from "lucide-react";
import type { DailyGuest } from "@/types";
import { request } from "@/utils/request";
import "./AccessCodeField.css";

function useDailyGuest() {
  const [guest, setGuest] = useState<DailyGuest | null>(null);
  useEffect(() => {
    let task: AbortController | undefined;
    let timer: number | undefined;
    async function refresh() {
      task?.abort();
      clearTimeout(timer);
      if (document.hidden) return;
      task = new AbortController();
      const { signal } = task;
      try {
        const { data } = await request<DailyGuest>({
          url: "/agent/guest",
          silent: true,
          signal,
        });
        if (signal.aborted) return;
        const remaining = data
          ? Date.parse(data.expiresAt) + 1000 - Date.now()
          : 0;
        setGuest(remaining > 0 ? data : null);
        timer = window.setTimeout(
          refresh,
          remaining > 0 ? Math.min(remaining, 60000) : 60000,
        );
      } catch {
        if (signal.aborted) return;
        setGuest(null);
        timer = window.setTimeout(refresh, 60000);
      }
    }
    void refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      task?.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return guest;
}

export function AccessCodeField({
  value,
  onChange,
  disabled,
  compact,
}: {
  value?: string;
  onChange?: (code: string) => void;
  disabled: boolean;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const guest = useDailyGuest();
  const code = value ?? draft;
  const change = onChange ?? setDraft;
  const filled = code.trim().toUpperCase() === guest?.code;
  const previous = useRef<string>();
  useEffect(() => {
    if (previous.current && code === previous.current && !filled)
      change(guest?.code ?? "");
    previous.current = guest?.code;
  }, [code, change, filled, guest?.code]);
  const input = (
    <input
      type="password"
      name="code"
      autoComplete="off"
      required
      value={code}
      aria-label="个人访问码"
      placeholder={compact ? "个人访问码" : undefined}
      disabled={disabled}
      onChange={(event) => change(event.target.value)}
    />
  );
  return (
    <>
      {compact ? input : <label>个人访问码{input}</label>}
      {guest && (
        <div className="daily-guest">
          <button
            type="button"
            disabled={disabled}
            onClick={() => change(guest.code)}
          >
            <span>
              每日游客码：<code>{guest.code}</code>
            </span>
            <span aria-live="polite">
              {filled ? <Check size={15} /> : <CornerLeftUp size={15} />}
              {filled ? "已填入" : "填入"}
            </span>
          </button>
          {filled
            ? "刷新、退出或换码后，游客历史无法恢复"
            : "游客共享额度，北京时间零点换码"}
        </div>
      )}
    </>
  );
}
