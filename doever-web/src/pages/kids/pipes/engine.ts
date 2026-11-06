import type { Garden, Progress } from "./types";

export const columns = 6;
export const rows = 4;
export const cloud = 6;
const cells = columns * rows;
export const directions = [1, 2, 4, 8];
const offsets = [-columns, 1, columns, -1];
export function rotate(mask: number) {
  return ((mask << 1) & 15) | (mask >> 3);
}
export function flower(mask: number) {
  return directions.includes(mask);
}
export function movable(mask: number) {
  return mask !== 0 && mask !== 15 && !flower(mask);
}
function adjacent(at: number, direction: number) {
  const next = at + offsets[direction];
  if (
    next < 0 ||
    next >= cells ||
    Math.abs((next % columns) - (at % columns)) > 1
  )
    return -1;
  return next;
}
const empty = () => Array<number>(cells).fill(0);

// Each bit marks a port, clockwise from north. Only mutually facing ports pass water.
export function flow(board: number[]) {
  const depth = empty().fill(-1),
    leaks = empty(),
    connected = [cloud];
  depth[cloud] = 0;
  for (const at of connected) {
    directions.forEach((port, d) => {
      if (!(board[at] & port)) return;
      const next = adjacent(at, d);
      if (next < 0 || !(board[next] & directions[(d + 2) % 4]))
        leaks[at] |= port;
      else if (depth[next] < 0) {
        depth[next] = depth[at] + 1;
        connected.push(next);
      }
    });
  }
  const pots = board.flatMap((mask, i) =>
    i !== cloud && flower(mask) ? [i] : [],
  );
  const watered = pots.filter((i) => depth[i] >= 0).length;
  const dry = board.some((mask, i) => mask && depth[i] < 0);
  const complete = !!pots.length && !dry && !leaks.some(Boolean);
  return { depth, leaks, watered, count: pots.length, complete, connected };
}

function link(board: number[], a: number, b: number) {
  const d = offsets.indexOf(b - a);
  if (
    d < 0 ||
    adjacent(a, d) !== b ||
    ((a === cloud || b === cloud) && a + b !== 2 * cloud + 1)
  )
    return false;
  board[a] |= directions[d];
  board[b] |= directions[(d + 2) % 4];
  return true;
}

export function extend(board: number[], from: number, to: number) {
  const next = board.slice();
  if (!board[from]) return;
  // Fill skipped cells on a fast stroke, turning at grid edges.
  let at = from;
  while (at !== to) {
    const dx = (to % columns) - (at % columns),
      dy = Math.floor(to / columns) - Math.floor(at / columns);
    const adjacent =
      at +
      (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : columns * Math.sign(dy));
    if (!link(next, at, adjacent)) return;
    at = adjacent;
  }
  return next;
}
export function erase(board: number[], at: number) {
  if (at === cloud || at === cloud + 1 || !board[at]) return board;
  const next = board.slice();
  next[at] = 0;
  const { depth, leaks } = flow(next);
  return next.map((mask, i) => (depth[i] < 0 ? 0 : mask & ~leaks[i]));
}
export function mix(solution: number[], random = Math.random) {
  const board = solution.map((m) => {
    if (!movable(m)) return m;
    const turns = 1 + Math.floor(random() * 3);
    for (let n = 0; n < turns; n++) m = rotate(m);
    return m;
  });
  if (flow(board).complete) {
    const index = board.findIndex(movable);
    if (index >= 0) board[index] = rotate(board[index]);
  }
  return board;
}

function garden(name: string, paths: number[][], turns: number[]): Garden {
  const solution = empty();
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      if (!link(solution, path[i - 1], path[i])) throw Error("花园水路不相邻");
    }
  const start = solution.slice();
  for (const at of turns) start[at] = rotate(start[at]);
  return { name, solution, start };
}
export const levels = [
  garden("第一朵花", [[6, 7, 8, 9, 10, 11]], [8]),
  garden("转个弯", [[6, 7, 8, 14, 20, 21, 22, 23]], [8, 8, 8, 20, 20, 20]),
  garden("山间小径", [[6, 7, 13, 14, 15, 9, 3, 4, 5]], [7, 13, 13, 15, 9, 3]),
  garden(
    "一水两用",
    [
      [6, 7, 8, 9, 10, 11],
      [8, 14, 20],
    ],
    [8, 8, 9, 14],
  ),
  garden(
    "三叶草",
    [
      [6, 7, 13, 14, 15, 16, 17],
      [14, 8, 2, 3],
      [16, 22],
    ],
    [7, 7, 13, 14, 8, 2, 2, 16, 16],
  ),
  garden(
    "十字花圃",
    [
      [6, 7, 8, 9, 10, 16, 22, 23],
      [9, 3, 4, 5],
      [9, 15, 21, 20, 19],
      [7, 13, 12],
    ],
    [7, 8, 10, 16, 22, 22, 3, 4, 15, 21, 13, 13],
  ),
  garden(
    "绕回来了",
    [
      [6, 7, 8, 9, 10, 11],
      [8, 14, 20, 21, 22, 16, 10],
      [16, 17],
      [9, 3, 2],
    ],
    [7, 8, 9, 9, 10, 14, 20, 21, 22, 16, 16, 3, 3],
  ),
  garden(
    "蝴蝶花园",
    [
      [6, 7, 8, 9, 10, 11],
      [7, 1, 2, 8, 14, 20, 19, 13, 12],
      [10, 4, 3, 9, 15, 21, 22, 16, 17],
      [13, 14],
      [15, 16],
    ],
    [7, 1, 1, 2, 8, 9, 10, 10, 4, 3, 13, 14, 15, 16, 16, 19, 20, 21, 22],
  ),
  garden(
    "满园花开",
    [
      [6, 7, 8, 14, 15, 9, 10, 16, 17, 23],
      [7, 13, 12, 18],
      [13, 19, 20, 21, 15],
      [8, 2, 1, 0],
      [2, 3, 9],
      [10, 4, 5],
      [21, 22, 16],
      [14, 20],
    ],
    [
      7, 8, 8, 2, 2, 1, 3, 4, 9, 10, 10, 12, 13, 14, 15, 16, 17, 17, 19, 20, 21,
      22,
    ],
  ),
];
export const studio = levels.length;
export function fresh(): Progress {
  const design = empty();
  link(design, cloud, cloud + 1);
  return {
    stage: 0,
    boards: [...levels.map((l) => l.start), design],
    cleared: [],
    design,
    editing: true,
  };
}

function validBoard(b: number[]) {
  return (
    Array.isArray(b) &&
    b.length === cells &&
    b.every((m) => Number.isInteger(m) && m >= 0 && m < 16)
  );
}
function compatible(mask: number, answer: number) {
  if (mask === answer) return true;
  if (!movable(answer)) return false;
  for (let n = 0; n < 3; n++) {
    answer = rotate(answer);
    if (answer === mask) return true;
  }
  return false;
}
export function isProgress(p: Progress) {
  if (!validBoard(p?.design) || p.design[cloud] !== 2) return false;
  const designFlow = flow(p.design);
  const valid = (stage: number) =>
    Number.isInteger(stage) && stage >= 0 && stage < studio;
  return (
    (valid(p?.stage) || p?.stage === studio) &&
    Array.isArray(p.cleared) &&
    p.cleared.length <= studio &&
    p.cleared.every(valid) &&
    typeof p.editing === "boolean" &&
    !designFlow.leaks.some(Boolean) &&
    !p.design.some((m, i) => m && designFlow.depth[i] < 0) &&
    (p.editing || designFlow.complete) &&
    Array.isArray(p.boards) &&
    p.boards.length === studio + 1 &&
    p.boards.every((board, i) => {
      const solution = i === studio ? p.design : levels[i].solution;
      return (
        validBoard(board) &&
        board.every((mask, j) =>
          i === studio && p.editing
            ? mask === solution[j]
            : compatible(mask, solution[j]),
        )
      );
    })
  );
}
