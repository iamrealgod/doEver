import spectral from "spectral.js";
import type { Recipe, Experiment } from "./types";
export const paints = [
  ["红", "#ff3036"],
  ["黄", "#ffdf12"],
  ["蓝", "#2454ec"],
  ["品红", "#f7269f"],
  ["青", "#00d3db"],
  ["白", "#ffffff"],
  ["黑", "#232037"],
] as const;
const colors = paints.map(([, hex]) => new spectral.Color(hex));
export const limit = 16;
export const goals = [
  { name: "橘子汽水", drops: [0, 1] },
  { name: "嫩叶", drops: [1, 2] },
  { name: "紫罗兰", drops: [2, 3] },
  { name: "樱花", drops: [0, 5, 5, 5] },
  { name: "海浪", drops: [4, 4, 2, 5] },
  { name: "晚霞", drops: [0, 1, 3, 5, 5] },
  { name: "薄荷糖", drops: [4, 4, 1, 5, 5, 5] },
  { name: "松林", drops: [1, 2, 2, 6] },
  { name: "星空", drops: [2, 3, 3, 6, 6] },
];
export function counts(drops: Recipe) {
  const n: number[] = paints.map(() => 0);
  for (const i of drops) n[i]++;
  return n;
}
// 聚合每种颜料后一次性混合，相同配比与滴入顺序无关。
export function mix(drops: Recipe) {
  if (!drops.length) return null;
  const sources = counts(drops)
    .map((n, i): [(typeof colors)[number], number] => [colors[i], n])
    .filter(([, n]) => n);
  return sources.length === 1 ? sources[0][0] : spectral.mix(...sources);
}
export function isRecipe(x: unknown): x is Recipe {
  return (
    Array.isArray(x) &&
    x.length > 0 &&
    x.length <= limit &&
    x.every((i) => Number.isInteger(i) && i >= 0 && i < paints.length)
  );
}
export function isExperiment(x: unknown): x is Experiment {
  const value = x as Experiment;
  return (
    Number.isInteger(value?.level) &&
    value.level >= -1 &&
    value.level < goals.length &&
    Array.isArray(value.drops) &&
    (!value.drops.length || isRecipe(value.drops))
  );
}
export function sameMix(a: Recipe, b: Recipe) {
  const n = counts(b);
  return counts(a).every((v, i) => v * b.length === n[i] * a.length);
}
export function matched(a: Recipe, b: Recipe) {
  const target = mix(b),
    ink = mix(a);
  return !!(
    ink &&
    target &&
    Math.hypot(...ink.OKLab.map((v, i) => v - target.OKLab[i])) <= 0.022
  );
}
export function hint(a: Recipe, b: Recipe) {
  const n = counts(b),
    current = counts(a);
  const extra = current.findIndex((c, i) => c > n[i]);
  if (extra !== -1) return { remove: true, id: extra };
  return { remove: false, id: b.find((i) => n[i] > current[i]) ?? b[0] };
}
