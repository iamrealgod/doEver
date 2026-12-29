import { useCallback, useEffect, useRef, useState } from "react";
import { type English, audioClips } from "./game";

export function useEnglish(voice: boolean, setVoice: (on: boolean) => void) {
  const current = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<number>();
  const [unavailable, showError] = useState(false);
  const [reading, showReading] = useState("");
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    const audio = current.current;
    if (!audio) return;
    current.current = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    showReading("");
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);
  useEffect(() => {
    if (!voice) stop();
  }, [stop, voice]);
  function read(text: English, explicit = false, after?: () => void) {
    stop();
    if (document.hidden) return;
    if (!voice) {
      if (!explicit) return after?.();
      setVoice(true);
    }

    const audio = new Audio(audioClips.get(text));
    current.current = audio;
    // 忽略上一个被中断的播放请求，避免误报错误或补播过期的答题音效。
    function finish(failed: boolean) {
      if (current.current !== audio) return;
      stop();
      showError(failed);
      after?.();
    }
    audio.onended = () => finish(false);
    audio.onerror = () => finish(true);
    showReading(text);
    showError(false);
    timer.current = window.setTimeout(() => finish(true), 12000);
    void audio.play().catch(() => finish(true));
  }
  return { read, stop, reading, unavailable: voice && unavailable };
}
