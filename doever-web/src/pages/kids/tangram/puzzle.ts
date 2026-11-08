import type { Board, Level, Piece, Point, Picture, State } from "./types";

export const width = 720,
  height = 520;
const large = [
    [0, 0],
    [4, 0],
    [2, 2],
  ],
  small = [
    [0, 0],
    [2, 0],
    [1, 1],
  ];
const shapes = [
  large,
  large,
  [
    [0, 0],
    [2, 0],
    [0, 2],
  ],
  small,
  small,
  [
    [0, 0],
    [1, 1],
    [0, 2],
    [-1, 1],
  ],
  [
    [0, 0],
    [2, 0],
    [3, 1],
    [1, 1],
  ],
];
export const names = [
  "红色大三角",
  "蓝色大三角",
  "黄色中三角",
  "紫色小三角",
  "橙色小三角",
  "青色正方形",
  "绿色平行四边形",
];
export const inks = [
  "#ff5351",
  "#2481eb",
  "#ffbf16",
  "#a065ef",
  "#ff8235",
  "#03bfb9",
  "#87c735",
];
export const empty = (id: number): Piece => ({
  id,
  x: width / 2,
  y: height / 2,
  turn: 0,
  flip: false,
});
const centroid = (ps: Point[]) => ({
  x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
  y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
});
function rotated(p: Piece) {
  const angle = (p.turn * Math.PI) / 4,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return shapes[p.id].map(([u, v]) => {
    const y = p.flip ? -v : v;
    return { x: u * c - y * s, y: u * s + y * c };
  });
}
export function points(p: Piece, unit: number) {
  const pts = rotated(p),
    center = centroid(pts);
  return pts.map(({ x, y }) => ({
    x: p.x + (x - center.x) * unit,
    y: p.y + (y - center.y) * unit,
  }));
}
export function vertices(p: Piece, unit: number) {
  return points(p, unit)
    .map(({ x, y }) => x + "," + y)
    .join(" ");
}
export function bounds(ps: Point[]) {
  const x = ps.map((p) => p.x),
    y = ps.map((p) => p.y);
  return {
    left: Math.min(...x),
    top: Math.min(...y),
    right: Math.max(...x),
    bottom: Math.max(...y),
  };
}

// 图纸记录每一块的起点、45 度转数与翻面。交互统一以重心为原点。
function level(name: string, mode: Level["mode"], layout: number[][]): Level {
  const pieces = layout.map(([x, y, turn, flip], id) => {
    const piece = { id, x, y, turn, flip: !!flip };
    const center = centroid(rotated(piece));
    return { ...piece, x: x + center.x, y: y + center.y };
  });
  const { left, right, top, bottom } = bounds(
    pieces.flatMap((p) => points(p, 1)),
  );
  const unit = Math.min(
    (width - 112) / (right - left),
    (height - 72) / (bottom - top),
  );
  return {
    name,
    mode,
    unit,
    targets: pieces.map((p) => ({
      ...p,
      x: width / 2 + unit * (p.x - (left + right) / 2),
      y: height / 2 + unit * (p.y - (top + bottom) / 2),
    })),
  };
}
const q = Math.SQRT2;
export const levels: Level[] = [
  level("出海小帆船", "彩色", [
    [0, 4, 0],
    [2, 4 - 2 * q, 1],
    [2, 4, 4],
    [4, 4, 0],
    [4, 6, 4],
    [4, 4, 0],
    [2, 4 - 2 * q, 0, 1],
  ]),
  level("拼回正方形", "彩色", [
    [0, 0, 0],
    [4, 0, 2],
    [0, 4, 6],
    [3, 3, 4],
    [0, 2, 6],
    [1, 1, 0],
    [1, 3, 0],
  ]),
  level("猫咪散步", "轮廓", [
    [1, 2, 0],
    [5, 2, 4],
    [1, 4, 6],
    [0, 1, 6],
    [2, -1, 2],
    [1, 0, 0],
    [3, 4, 0, 1],
  ]),
  level("飞翔的风筝", "轮廓", [
    [0, 2, 0],
    [4, 2, 4],
    [2, 4, 1],
    [1, 5 + q, 4],
    [3, 5 + q, 0],
    [2, 4 + q, 0],
    [2, 6 + q, 0],
  ]),
  level("冲天火箭", "剪影", [
    [0, 2, 0],
    [4, 2, 4],
    [2, 6, 1],
    [0, 4, 6],
    [4, 2, 2],
    [2, 4, 0],
    [2, 6, 4, 1],
  ]),
  level("海底小鱼", "剪影", [
    [0, 2, 0],
    [4, 2, 4],
    [4, 2, 7],
    [2, 0, 0],
    [4, 4, 4],
    [2, 4, 0],
    [2, 0, 4, 1],
  ]),
  { name: "自由拼画", mode: "彩色", unit: 52, targets: [] },
];
export const free = levels.length - 1;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const sameShape = (a: Piece, b: Piece) => shapes[a.id] === shapes[b.id];
export function aligned(p: Piece, target: Piece) {
  if (!sameShape(p, target)) return false;
  const local = points({ ...p, x: 0, y: 0 }, 1);
  return points({ ...target, x: 0, y: 0 }, 1).every((a) =>
    local.some((b) => distance(a, b) < 1e-6),
  );
}
export function match(p: Piece, target: Piece) {
  return distance(p, target) < 0.01 && aligned(p, target);
}
export function available(p: Piece, board: Board, level: Level) {
  return level.targets.filter(
    (t) =>
      sameShape(p, t) &&
      !board.some((other) => other.id !== p.id && match(other, t)),
  );
}
export function clamp(p: Piece, unit: number) {
  const box = bounds(points(p, unit));
  return {
    ...p,
    x: p.x + Math.max(8 - box.left, 0) - Math.max(8 + box.right - width, 0),
    y: p.y + Math.max(8 - box.top, 0) - Math.max(8 + box.bottom - height, 0),
  };
}
export function snap(p: Piece, board: Board, level: Level) {
  const { unit } = level;
  const target = available(p, board, level).sort(
    (a, b) => distance(p, a) - distance(p, b),
  )[0];
  if (target && distance(target, p) < unit * 0.82) {
    if (level.mode === "彩色" || aligned(p, target))
      return { ...target, id: p.id };
    return clamp({ ...p, x: target.x, y: target.y }, unit);
  }
  // 自由拼画与多解挑战也可以借邻块的角对齐。
  const neighbors = board
    .filter((o) => o.id !== p.id)
    .flatMap((o) => points(o, unit));
  let tolerance = unit * 0.23,
    shifted = p;
  for (const a of points(p, unit))
    for (const b of neighbors) {
      const d = distance(a, b);
      if (d < tolerance) {
        tolerance = d;
        shifted = { ...p, x: p.x + b.x - a.x, y: p.y + b.y - a.y };
      }
    }
  return clamp(shifted, unit);
}
export function correct(board: Board, level: Level) {
  return level.targets.filter((t) => board.some((p) => match(p, t))).length;
}

// 同一剪影可能有多种合法排法。浏览器用同向子路径填充整幅剪影，再比较覆盖区域。
function mask(board: Board, unit: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!,
    path = new Path2D();
  board.forEach((piece) => {
    const ps = points(piece, unit);
    if (piece.flip) ps.reverse();
    path.moveTo(ps[0].x, ps[0].y);
    for (const p of ps.slice(1)) path.lineTo(p.x, p.y);
    path.closePath();
  });
  ctx.fill(path);
  return ctx.getImageData(0, 0, width, height).data;
}
export function completed(board: Board, level: Level) {
  if (!level.targets.length || board.length !== 7) return false;
  if (correct(board, level) === 7) return true;
  const a = mask(board, level.unit),
    b = mask(level.targets, level.unit);
  let sum = 0;
  for (let i = 3; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]);
    if (sum > 255 * level.unit * 0.6) return false;
  }
  return true;
}
export function valid(board: unknown, unit: number): board is Board {
  return (
    Array.isArray(board) &&
    board.length <= 7 &&
    board.every((p, i) => {
      if (
        !p ||
        !Number.isInteger(p.id) ||
        !shapes[p.id] ||
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isInteger(p.turn) ||
        p.turn < 0 ||
        p.turn > 7 ||
        typeof p.flip !== "boolean" ||
        board.some((other, j) => j < i && other.id === p.id)
      )
        return false;
      return distance(p, clamp(p, unit)) < 0.01;
    })
  );
}
export const albumKey = "doever.kids.tangram.album",
  saveKey = "doever.kids.tangram.v1";
export function album(): Picture[] {
  try {
    const data = JSON.parse(localStorage.getItem(albumKey) ?? "null");
    if (Array.isArray(data))
      return data
        .filter(
          (s) =>
            s &&
            s.unit >= 40 &&
            s.unit <= 120 &&
            typeof s.unit === "number" &&
            valid(s.board, s.unit),
        )
        .slice(0, 16);
  } catch {
    /* 存储不可用时仍能玩 */
  }
  return [];
}
export function restore(): State {
  let data;
  try {
    data = JSON.parse(localStorage.getItem(saveKey) ?? "null");
  } catch {
    data = null;
  }
  return {
    index: Number.isInteger(data?.index) && levels[data.index] ? data.index : 0,
    wins: levels.flatMap((_, i) =>
      i < free && Array.isArray(data?.wins) && data.wins.includes(i) ? [i] : [],
    ),
    drafts: levels.map((l, i) =>
      valid(data?.drafts?.[i], l.unit) ? data.drafts[i] : [],
    ),
  };
}
