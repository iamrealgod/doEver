import { useEffect, useRef, useState } from "react";
import { usePlaySound } from "../sound";
import { sound } from "./audio";
import { duration } from "./score";
import type { Song } from "./types";

export function useBand(song: Song, loop: boolean) {
  const { enable, effects } = usePlaySound();
  const state = useRef({ song, loop }),
    cancel = useRef<() => void>();
  const [step, show] = useState(-1),
    [failed, warn] = useState(false);
  useEffect(() => {
    state.current = { song, loop };
  }, [song, loop]);
  function stop() {
    cancel.current?.();
    show(-1);
  }
  useEffect(() => {
    function pause() {
      if (document.hidden) stop();
    }
    document.addEventListener("visibilitychange", pause);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      window.removeEventListener("pagehide", stop);
      cancel.current?.();
    };
  }, []);
  function listen(mask: number, instrument = song.instrument) {
    if (!effects || !mask) return;
    const ctx = enable();
    if (ctx) sound(ctx.destination, mask, instrument, ctx.currentTime);
    else warn(true);
  }
  function start() {
    const ctx = enable();
    if (!ctx) {
      warn(true);
      return;
    }
    stop();
    warn(false);
    const out = ctx.createGain();
    out.connect(ctx.destination);
    let t = ctx.currentTime + 0.04,
      index = 0,
      timeout = 0,
      visual = 0;
    const halt = () => {
      clearTimeout(timeout);
      clearTimeout(visual);
      out.disconnect();
      cancel.current = undefined;
    };
    cancel.current = halt;
    show(0);
    // 用音频时钟预排下一列，定时器只负责补充队列和移动光标。
    function queue() {
      const { song, loop } = state.current;
      if (!ctx || cancel.current !== halt) return;
      if (ctx.currentTime + 0.07 < t) {
        timeout = window.setTimeout(queue, 25);
        return;
      }
      if (index === song.bars.length * 8) {
        if (!loop) {
          visual = window.setTimeout(
            stop,
            Math.max(0, (t - ctx.currentTime) * 1000) + 250,
          );
          return;
        }
        index = 0;
      }
      t = Math.max(t, ctx.currentTime);
      const i = index++;
      sound(out, song.bars[i >> 3][i % 8], song.instrument, t);
      visual = window.setTimeout(() => show(i), (t - ctx.currentTime) * 1000);
      t += duration(song);
      timeout = window.setTimeout(queue, 55);
    }
    void ctx
      .resume()
      .then(queue)
      .catch(() => {
        if (cancel.current === halt) {
          stop();
          warn(true);
        }
      });
  }
  return { step, listen, failed, start, stop };
}
