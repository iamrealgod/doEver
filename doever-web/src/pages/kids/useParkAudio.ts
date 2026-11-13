import { useCallback, useEffect, useRef, useState } from "react";
import type { Cue } from "./sound";

const key = "doever.kids.sound";
const cues = {
  tap: [523],
  step: [392],
  hint: [440, 523],
  success: [523, 659, 784],
  finish: [523, 659, 784, 1047],
};
const melody = [
  392, 0, 523, 587, 659, 0, 523, 0, 440, 0, 493, 523, 392, 0, 0, 0, 330, 392,
  440, 0, 523, 0, 659, 784, 587, 0, 493, 0, 523, 0, 0, 0,
];
function preferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    return {
      music: saved?.music === true,
      effects: saved?.effects !== false,
      voice: saved?.voice !== false,
    };
  } catch {
    return { music: false, effects: true, voice: true };
  }
}
function note(
  ctx: AudioContext,
  hz: number,
  delay: number,
  duration: number,
  level: number,
) {
  const sound = ctx.createOscillator(),
    amp = ctx.createGain(),
    start = ctx.currentTime + delay;
  sound.frequency.value = hz;
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(level, start + 0.018);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  sound.connect(amp).connect(ctx.destination);
  sound.start(start);
  sound.stop(start + duration + 0.01);
}
export function useParkAudio(composing: boolean) {
  const [prefs, setPrefs] = useState(preferences);
  const [context, setContext] = useState<AudioContext | null>(null);
  const engine = useRef<AudioContext | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const enable = useCallback(() => {
    if (document.hidden) return;
    try {
      if (!engine.current) {
        engine.current = new AudioContext();
        setContext(engine.current);
      }
      if (engine.current.state !== "running")
        void engine.current.resume().catch(() => setUnavailable(true));
      return engine.current;
    } catch {
      setUnavailable(true);
    }
  }, []);
  useEffect(() => {
    function wake() {
      if (prefs.music || prefs.effects) enable();
    }
    function pause() {
      if (document.hidden && engine.current)
        void engine.current.suspend().catch(() => {});
    }
    window.addEventListener("pointerup", wake);
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.removeEventListener("pointerup", wake);
      window.removeEventListener("keydown", wake);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [enable, prefs.music, prefs.effects]);
  useEffect(
    () => () => {
      void engine.current?.close().catch(() => {});
      engine.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!context || !prefs.music || composing) return;
    let index = 0;
    function tick() {
      if (!context || document.hidden || context.state !== "running") return;
      const pitch = melody[index++ % melody.length];
      if (pitch) note(context, pitch, 0, 0.74, 0.035);
    }
    tick();
    const timer = window.setInterval(tick, 450);
    return () => clearInterval(timer);
  }, [context, prefs.music, composing]);
  const play = useCallback(
    (cue: Cue) => {
      if (!prefs.effects) return;
      const ctx = enable();
      if (ctx)
        cues[cue].forEach((hz, i) => note(ctx, hz, i * 0.1, 0.21, 0.075));
    },
    [enable, prefs.effects],
  );
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
    } catch {
      /* This tab can still control sound. */
    }
  }, [prefs]);
  const change = useCallback(
    (prop: keyof typeof prefs, on: boolean) => {
      setPrefs((prev) => ({ ...prev, [prop]: on }));
      if (prop !== "voice" && on) {
        const ctx = enable();
        if (ctx && prop === "effects") note(ctx, 523, 0, 0.22, 0.07);
      }
    },
    [enable],
  );
  const setVoice = useCallback((on: boolean) => change("voice", on), [change]);
  return { ...prefs, play, change, setVoice, unavailable, enable };
}
