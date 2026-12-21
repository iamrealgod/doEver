import { useEffect, useRef, useState } from "react";
import {
  currentAccess,
  setPersonalCode,
  usePersonalAccess,
} from "@/hooks/usePersonalAccess";
import { request, resolveAccessCode } from "@/utils/request";
import { speechTerms } from "@/utils/voice";
import type { SpeechTask, TtsQuota, Voice } from "@/types";

async function loadVoices(code: string) {
  const { data } = await request<Voice[]>({
    url: "/tts/voices",
    headers: { "X-TTS-Code": code },
    silent: true,
  });
  if (!data?.length) throw Error("暂无音色");
  return data;
}

export function useReader(initialText: string, cloud: boolean) {
  const access = usePersonalAccess();
  const [input, setCode] = useState("");
  const code = access.code || input;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voice, setVoice] = useState("");
  const [text, setText] = useState(initialText);
  const [quota, setQuota] = useState<TtsQuota | null>(null);
  const [termText, setTermText] = useState("");
  const { terms, termsError } = speechTerms(termText);
  const [web, setWeb] = useState(false);
  const [url, setUrl] = useState("");
  const source = web ? url.trim() : text;
  const [task, setTask] = useState<SpeechTask | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active =
    task && task.status !== "COMPLETED" && task.status !== "FAILED"
      ? task.id
      : "";
  const [recognizing, setRecognizing] = useState(false);
  const connected = !!access.code && voices.length > 0;
  const restoring = cloud && !!access.code && !connected && !error;
  const busy = loading || recognizing || !!active || restoring;
  useEffect(() => {
    if (!restoring) return;
    let stopped = false;
    loadVoices(access.code)
      .then((items) => {
        if (stopped) return;
        setVoices(items);
        setVoice(items[0].id);
      })
      .catch((e) => {
        if (!stopped) setError(e.message);
      });
    return () => {
      stopped = true;
    };
  }, [restoring, access]);
  const [refresh, setRefresh] = useState(0);
  const refreshQuota = () => setRefresh((v) => v + 1);
  const [revision, setRevision] = useState(access.revision);
  if (revision !== access.revision) {
    setRevision(access.revision);
    setVoices([]);
    setVoice("");
    setTask(null);
    setQuota(null);
    setLoading(false);
    setError("请重新输入个人访问码");
  }
  useEffect(() => {
    if (!connected || active) return;
    let stopped = false;
    async function update() {
      try {
        const { data } = await request<TtsQuota>({
          url: "/tts/quota",
          headers: { "X-TTS-Code": code },
          silent: true,
        });
        if (!stopped) setQuota(data);
      } catch {
        if (!stopped) setQuota(null);
      }
    }
    void update();
    window.addEventListener("focus", update);
    return () => {
      stopped = true;
      window.removeEventListener("focus", update);
    };
  }, [code, connected, active, refresh]);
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
        reader.onerror = () => reject(Error("读取文件失败"));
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
      if (currentAccess() !== access) return;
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
    const header = { "X-TTS-Code": code.trim() };
    try {
      if (!connected) {
        if (access.code) return;
        const credential = await resolveAccessCode(code);
        const data = await loadVoices(credential);
        if (!mounted.current || currentAccess() !== access) return;
        setPersonalCode(credential);
        setCode("");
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
            terms,
            semanticEnabled: false,
          },
        });
        if (!data) throw Error("未获取到任务");
        if (currentAccess() !== access) return;
        setTask(data);
        refreshQuota();
      }
    } catch (e) {
      setError((e as Error).message);
      refreshQuota();
    } finally {
      setLoading(false);
    }
  }
  function reset() {
    setPersonalCode("");
    setRevision(currentAccess().revision);
    setCode("");
    setVoices([]);
    setQuota(null);
    setVoice("");
    setWeb(false);
    setUrl("");
    setTermText("");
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
    signedIn: !!access.code,
    code,
    setCode,
    voices,
    voice,
    setVoice,
    text,
    setText,
    terms,
    termsError,
    termText,
    setTermText,
    web,
    setWeb,
    url,
    setUrl,
    source,
    quota,
    refreshQuota,
    connected,
    busy,
    recognize,
    recognizing,
    submit,
    reset,
    setTask,
    deleted: (id: string) => setTask((prev) => (prev?.id === id ? null : prev)),
    status,
    task,
    error,
    retry: active && error ? () => setError("") : null,
  };
}
