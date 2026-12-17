import { useEffect, useRef, useState } from "react";
import toWav from "audiobuffer-to-wav";
import { request } from "@/utils/request";
import { currentAccess } from "@/hooks/usePersonalAccess";
import { today, type Action, type LedgerReply } from "@/utils/ledger";

async function encodeAudio(chunks: Blob[]) {
  const converter = new OfflineAudioContext(1, 1, 16000);
  const decoded = await converter
    .decodeAudioData(await new Blob(chunks).arrayBuffer())
    .catch(() => {
      throw Error("音频无法解码，请重新录音或用文字记账");
    });
  if (decoded.duration < 0.6) throw Error("录音太短，请重新录制");
  const output = new OfflineAudioContext(1, decoded.length, 16000);
  const source = output.createBufferSource();
  source.buffer = decoded;
  source.connect(output.destination);
  source.start();
  const wave = toWav(await output.startRendering());
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("无法读取录音"));
    reader.readAsDataURL(new Blob([wave]));
  });
}

export function useLedgerSpeech(
  code: string,
  save: (actions: Action[]) => void,
) {
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [text, setText] = useState("");
  const [retry, setRetry] = useState<Blob[]>();
  const control = useRef<AbortController | null>(null);
  const finish = useRef<(() => void) | null>(null);

  function cancel() {
    control.current?.abort();
    control.current = null;
    setStatus("");
    setRetry(undefined);
    setError("");
  }

  useEffect(() => {
    function hide() {
      if (document.hidden && finish.current) cancel();
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      control.current?.abort();
    };
  }, []);

  async function run(input?: string | Blob[]) {
    if (control.current) return;
    const task = new AbortController();
    const { signal } = task;
    control.current = task;
    setError("");
    setRetry(undefined);
    let clips: Blob[] | undefined;
    try {
      const config = {
        method: "POST",
        headers: { "X-TTS-Code": code },
        signal,
        timeout: 150000,
        silent: true,
      };
      let words = "";
      if (typeof input === "string") words = input.trim();
      else {
        clips = input ?? (await record(signal));
        if (signal.aborted) return;
        setStatus("正在转写");
        const audio = await encodeAudio(clips);
        const { data } = await request<string>({
          ...config,
          url: "/tts/transcribe",
          data: { audio },
        });
        words = data?.trim() ?? "";
      }
      if (signal.aborted) return;
      if (!words || words.length > 500)
        throw Error("请用 1 至 500 个字说清项目和金额");
      setStatus("正在分笔");
      const { data } = await request<LedgerReply>({
        ...config,
        url: "/ledger/parse",
        data: { text: words, today: today() },
      });
      if (signal.aborted) return;
      if (!data?.actions) throw Error("未解析到收支，请重新输入");
      save(data.actions);
      if (typeof input === "string") setText("");
    } catch (e) {
      if (!signal.aborted) {
        setError(e instanceof Error ? e.message : "记账失败，请重试");
        if (currentAccess().code === code) setRetry(clips);
      }
    } finally {
      if (control.current === task) {
        control.current = null;
        setStatus("");
      }
    }
  }

  async function record(signal: AbortSignal) {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      !window.MediaRecorder ||
      !window.OfflineAudioContext
    )
      throw Error(
        "请用支持录音的浏览器通过 HTTPS 或本机地址打开，也可以用文字记账",
      );
    setStatus("正在打开麦克风");
    const stream = await navigator.mediaDevices
      .getUserMedia({ audio: { channelCount: 1 } })
      .catch(() => {
        throw Error("无法使用麦克风，请检查设备和浏览器的录音权限");
      });
    try {
      if (signal.aborted || document.hidden) throw Error("已取消录音");
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const started = Date.now();
      setSeconds(0);
      setStatus("录音中");
      return await new Promise<Blob[]>((resolve, reject) => {
        let submitted = false;
        const stop = () => {
          if (recorder.state === "recording") recorder.stop();
        };
        const timer = window.setInterval(() => {
          const elapsed = Math.floor((Date.now() - started) / 1000);
          setSeconds(elapsed);
          if (elapsed >= 60) stop();
        }, 250);
        const cleanup = () => {
          window.clearInterval(timer);
          signal.removeEventListener("abort", stop);
          if (finish.current === submit) finish.current = null;
        };
        function submit() {
          submitted = true;
          stop();
        }
        finish.current = submit;
        signal.addEventListener("abort", stop);
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onerror = () => {
          cleanup();
          reject(Error("录音失败，请重试"));
        };
        recorder.onstop = () => {
          cleanup();
          if (!submitted) reject(Error("录音已中断或超过 60 秒，请重新录音"));
          else resolve(chunks);
        };
        try {
          recorder.start();
        } catch {
          cleanup();
          reject(Error("无法开始录音，请检查浏览器权限"));
        }
      });
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  }
  return {
    run,
    cancel,
    finish: () => finish.current?.(),
    status,
    error,
    seconds,
    text,
    setText,
    retry,
  };
}
