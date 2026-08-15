import { useEffect, useState } from "react";
import { request } from "@/utils/request";
import type { SpeechTask, Voice } from "@/types";

export function useReader() {
  const [code, setCode] = useState("");
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState("");
  const [text, setText] = useState("");
  const [web, setWeb] = useState(false);
  const [url, setUrl] = useState("");
  const source = web ? url.trim() : text;
  const [semantic, setSemantic] = useState(true);
  const [task, setTask] = useState<SpeechTask | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active =
    task && task.status !== "COMPLETED" && task.status !== "FAILED"
      ? task.id
      : "";
  const [recognizing, setRecognizing] = useState(false);
  const busy = loading || recognizing || !!active;
  useEffect(() => {
    if (!active || error) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const { data } = await request<SpeechTask>({
          url: "/tts/tasks/" + active,
          headers: { "X-TTS-Code": code },
          silent: true,
        });
        if (stopped) return;
        if (!data) throw Error("未获取到任务状态");
        setTask(data);
        if (data.status !== "COMPLETED" && data.status !== "FAILED")
          timer = setTimeout(poll, 2000);
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      }
    }
    timer = setTimeout(poll, 2000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [active, code, error]);

  async function recognize(file: File) {
    if (busy) return;
    setError("");
    setRecognizing(true);
    try {
      const audio =
        /\.(mp3|m4a|wav)$/i.test(file.name) || file.type.startsWith("audio/");
      if (audio && file.size > 8388608) throw Error("请使用 8 MB 以内的音频");
      if (!audio && file.size > 3145728) throw Error("请使用 3 MB 以内的图片");
      const encoded = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () => reject(Error("读取图片失败"));
        reader.readAsDataURL(file);
      });
      const { data } = await request<string>({
        url: audio ? "/tts/transcribe" : "/tts/recognize",
        method: "POST",
        headers: { "X-TTS-Code": code },
        data: audio ? { audio: encoded } : { image: encoded },
        timeout: 190000,
        silent: true,
      });
      if (!data) throw Error("未识别到文字");
      setText(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRecognizing(false);
    }
  }
  async function submit() {
    if (busy) return;
    setLoading(true);
    setError("");
    const header = { "X-TTS-Code": code };
    try {
      if (!voices.length) {
        const { data } = await request<Voice[]>({
          url: "/tts/voices",
          headers: header,
          silent: true,
        });
        if (!data?.length) throw Error("暂无音色");
        setVoices(data);
        setVoice(data[0].id);
      } else {
        const { data } = await request<SpeechTask>({
          url: web ? "/tts/web-tasks" : "/tts/tasks",
          method: "POST",
          headers: header,
          silent: true,
          data: {
            ...(web ? { url: source } : { text }),
            voiceId: voice,
            semanticEnabled: semantic,
          },
        });
        if (!data) throw Error("未获取到任务");
        setTask(data);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  function reset() {
    setCode("");
    setVoices([]);
    setTask(null);
    setError("");
  }
  const status = task
    ? {
        FETCHING: "读取网页中",
        READING: "分析文章中",
        WRITING: "生成讲稿中",
        PENDING: "正在排队",
        ANALYZING: "正在分析语气",
        SYNTHESIZING: "正在合成 · " + task.progress + "%",
        COMPLETED: "已生成 · 已保存至历史记录",
        FAILED: task.error || "生成失败",
      }[task.status]
    : "";
  return {
    code,
    setCode,
    voices,
    voice,
    setVoice,
    text,
    setText,
    web,
    setWeb,
    url,
    setUrl,
    source,
    semantic,
    setSemantic,
    busy,
    recognize,
    recognizing,
    submit,
    reset,
    deleted: (id: string) => setTask((prev) => (prev?.id === id ? null : prev)),
    status,
    task,
    error,
    retry: active && error ? () => setError("") : null,
  };
}
