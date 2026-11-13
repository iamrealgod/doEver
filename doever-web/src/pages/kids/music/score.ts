import type { Song } from "./types";
// 每一列用 8 位分别记录六个音高、拍手和鼓点。
export const names = ["高音哆", "啦", "嗦", "咪", "来", "哆", "拍手", "大鼓"];
export const notes = ["哆⁺", "啦", "嗦", "咪", "来", "哆"];
export const frequency = [523.25, 440, 392, 329.63, 293.66, 261.63];
export const blank = () => Array<number>(8).fill(0);
export const patterns = [
  { title: "跳房子", bar: [32, 32, 4, 4, 2, 2, 4, 0] },
  { title: "爬山坡", bar: [160, 16, 72, 4, 130, 1, 68, 0] },
  { title: "小鼓队", bar: [168, 64, 4, 80, 148, 2, 72, 132] },
];
export const demo: Song = {
  bars: [[160, 8, 68, 2, 132, 8, 80, 0]],
  tempo: 100,
  instrument: 0,
};
export function isSong(x: unknown): x is Song {
  const s = x as Song;
  return (
    Array.isArray(s?.bars) &&
    s.bars.length >= 1 &&
    s.bars.length <= 2 &&
    s.bars.every(
      (bar) =>
        Array.isArray(bar) &&
        bar.length === 8 &&
        bar.every((v) => Number.isInteger(v) && v >= 0 && v <= 255),
    ) &&
    Number.isInteger(s.tempo) &&
    s.tempo >= 60 &&
    s.tempo <= 160 &&
    [0, 1, 2].includes(s.instrument)
  );
}
export function sameSong(a: Song, b: Song) {
  return (
    a.instrument === b.instrument &&
    a.tempo === b.tempo &&
    a.bars.flat().join() === b.bars.flat().join()
  );
}
export const duration = (song: Song) => 30 / song.tempo;
export function paint(bar: number[], from: number, to: number, on: boolean) {
  const next = bar.slice();
  const x = from % 8,
    y = Math.floor(from / 8),
    dx = (to % 8) - x,
    dy = Math.floor(to / 8) - y;
  const n = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= n; i++) {
    const col = x + Math.round((dx * i) / n),
      bit = 1 << (y + Math.round((dy * i) / n));
    next[col] = on ? next[col] | bit : next[col] & ~bit;
  }
  return next;
}
