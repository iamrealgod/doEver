import { useCallback, useEffect, useRef, useState } from "react";
import { chineseVoices, speechLines } from "@/utils/voice";

function voiceKey(v: SpeechSynthesisVoice) {
  return JSON.stringify([v.voiceURI, v.lang, v.name, v.localService]);
}

export function useLocalSpeech(text: string) {
  const synth = window.speechSynthesis;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selected, setSelected] = useState("");
  const [speed, setSpeed] = useState(1);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState("");
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const timer = useRef<number>();
  const lines = speechLines(text);
  const voice = voices.find((v) => voiceKey(v) === selected) ?? voices[0];
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    if (current.current) {
      current.current = null;
      synth?.cancel();
    }
    setActive(-1);
    setError("");
  }, [synth]);

  useEffect(() => {
    if (!synth) return;
    function refresh() {
      setVoices([
        ...new Map(
          chineseVoices(synth.getVoices()).map((v) => [voiceKey(v), v]),
        ).values(),
      ]);
    }
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      synth.removeEventListener("voiceschanged", refresh);
      window.removeEventListener("pagehide", stop);
    };
  }, [synth, stop]);

  function play(index: number) {
    stop();
    if (!voice || !lines[index]) return;
    function fail() {
      stop();
      setError("朗读失败，请更换中文音色或检查系统的语音服务。");
    }
    function speak(i: number) {
      try {
        const utterance = new SpeechSynthesisUtterance(lines[i]);
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = speed;
        current.current = utterance;
        utterance.onend = () => {
          if (current.current !== utterance) return;
          window.clearTimeout(timer.current);
          current.current = null;
          if (i + 1 < lines.length) speak(i + 1);
          else setActive(-1);
        };
        utterance.onerror = () => {
          if (current.current === utterance) fail();
        };
        setActive(i);
        timer.current = window.setTimeout(
          fail,
          12000 + (lines[i].length * 900) / speed,
        );
        synth.speak(utterance);
      } catch {
        fail();
      }
    }
    speak(index);
  }

  return {
    lines,
    active,
    play,
    stop,
    speed,
    changeSpeed(value: number) {
      stop();
      setSpeed(value);
    },
    selected: voice ? voiceKey(voice) : "",
    select(value: string) {
      stop();
      setSelected(value);
    },
    options: voices.map((v) => ({
      value: voiceKey(v),
      label: v.name,
      description: v.lang + (v.localService ? " · 本机" : " · 联网"),
    })),
    error:
      !synth || !window.SpeechSynthesisUtterance
        ? "浏览器不支持系统朗读，请切换至云端生成。"
        : !voice
          ? "未找到中文音色，请在系统中安装中文语音包，或切换至云端生成。"
          : error,
    available: !!voice && !!window.SpeechSynthesisUtterance,
    online: !!voice && !voice.localService,
  };
}
