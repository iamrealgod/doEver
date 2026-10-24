import { useCallback, useEffect, useRef, useState } from "react";

// 只在点击时读固定词句。播放新线索时先废弃旧回调，防止快速点击触发过期的错误。
export function useEnglish(voice: boolean, setVoice: (on: boolean) => void) {
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<number>();
  const [unavailable, showError] = useState(false);
  const [reading, showReading] = useState("");
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    if (!current.current) return;
    current.current = null;
    window.speechSynthesis?.cancel();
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
  function read(text: string, explicit = false) {
    stop();
    if (!voice) {
      if (!explicit) return;
      setVoice(true);
    }
    if (document.hidden) return;
    const fail = () => {
      stop();
      showError(true);
    };
    try {
      const synth = window.speechSynthesis;
      const u = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
      if (voices.length && !english.length) return fail();
      u.voice =
        english.find((v) => v.localService && v.lang === "en-US") ??
        english.find((v) => v.localService) ??
        english[0] ??
        null;
      u.lang = u.voice?.lang ?? "en-US";
      u.rate = 0.85;
      current.current = u;
      u.onerror = () => {
        if (current.current === u) fail();
      };
      u.onend = () => {
        if (current.current !== u) return;
        window.clearTimeout(timer.current);
        current.current = null;
        showReading("");
      };
      u.onstart = () => {
        if (current.current === u) showError(false);
      };
      showReading(text);
      timer.current = window.setTimeout(fail, text.length > 12 ? 13000 : 5000);
      synth.speak(u);
    } catch {
      fail();
    }
  }
  return { read, stop, reading, unavailable: voice && unavailable };
}
