import { useEffect, useState } from "react";
import { request } from "@/utils/request";
import type { SpeechTask } from "@/types";

export function TaskHistory({
  code,
  current,
  onDeleted,
}: {
  code: string;
  current?: SpeechTask | null;
  onDeleted: (id: string) => void;
}) {
  const [rows, setRows] = useState<SpeechTask[]>([]);
  const [offset, setOffset] = useState(0);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const { data } = await request<SpeechTask[]>({
          url: "/tts/tasks?offset=" + offset,
          headers: { "X-TTS-Code": code },
          silent: true,
        });
        if (stopped) return;
        const list = data ?? [];
        setRows(list);
        setError("");
        if (list.some((t) => !["COMPLETED", "FAILED"].includes(t.status)))
          timer = setTimeout(load, 3000);
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      }
    }
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [code, offset, version, current?.id, current?.status]);
  async function remove(t: SpeechTask) {
    if (
      busy ||
      !window.confirm("永久删除「" + t.title + "」的记录和生成音频？")
    )
      return;
    setBusy(true);
    try {
      await request<void>({
        url: "/tts/tasks/" + encodeURIComponent(t.id),
        method: "DELETE",
        headers: { "X-TTS-Code": code },
        silent: true,
      });
      onDeleted(t.id);
      setRows((prev) => prev.filter((row) => row.id !== t.id));
      if (rows.length === 1 && offset) setOffset(offset - 30);
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <div className="row">
        <h2>历史任务</h2>
        <button className="plain" onClick={() => setVersion((v) => v + 1)}>
          刷新
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!rows.length && !error && <p>暂无任务</p>}
      {rows.map((t) => (
        <div className="row task-entry" key={t.id}>
          <span>{t.title}</span>
          <span>
            {
              {
                FETCHING: "读取网页中",
                READING: "分析文章中",
                WRITING: "生成讲稿中",
                PENDING: "排队中",
                ANALYZING: "分析中",
                SYNTHESIZING: "生成中 " + t.progress + "%",
                COMPLETED: "已完成",
                FAILED: "失败",
              }[t.status]
            }
          </span>
          {(t.status === "COMPLETED" || t.status === "FAILED") && (
            <button
              className="plain"
              disabled={busy}
              onClick={() => void remove(t)}
            >
              删除
            </button>
          )}
        </div>
      ))}
      {offset > 0 && (
        <button onClick={() => setOffset(offset - 30)}>上一页</button>
      )}
      {rows.length === 30 && (
        <button onClick={() => setOffset(offset + 30)}>下一页</button>
      )}
    </section>
  );
}
