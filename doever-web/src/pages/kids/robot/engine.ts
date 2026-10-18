import type {
  Direction,
  Position,
  Program,
  Progress,
  Step,
  Tile,
} from "./types";

export const size = 5;
export const limit = 18;
export const levels = [
  {
    name: "初次出航",
    map: ["##.##", "#...#", "S.*.F", "#...#", "##.##"].join(""),
  },
  {
    name: "转个弯",
    map: ["##..F", "#...#", ".#..#", "S.*##", "#..##"].join(""),
  },
  {
    name: "双星码头",
    map: ["#..##", ".*#*.", "#...#", "S.#.F", "#..##"].join(""),
  },
  {
    name: "云朵阶梯",
    map: ["###.F", "##.*.", "#.*.#", "..###", "S.###"].join(""),
  },
  {
    name: "珊瑚回廊",
    map: ["*..#F", ".#.#.", ".#*..", ".###.", "S...*"].join(""),
  },
  {
    name: "弹簧码头",
    map: ["#..##", "..#..", "S^#*F", "..#..", "###.#"].join(""),
  },
  {
    name: "跨海大跳",
    map: ["F.#^.", ".##.*", ".#.##", "..##^", "S^#*."].join(""),
  },
  {
    name: "星光交错",
    map: ["F.#.*", "..#..", "*^...", "####^", "S^#.*"].join(""),
  },
  {
    name: "飞跃群岛",
    map: ["###.F", "#.^#*", ".#*#.", "^#*..", "S..##"].join(""),
  },
];
export const workshop = levels.length;
export const empty: Program = { moves: [], loops: 1 };

const offsets = { up: -size, right: 1, down: size, left: -1 };
export const directions = Object.keys(offsets) as Direction[];
export const names = { up: "向上", right: "向右", down: "向下", left: "向左" };

export function start(map: string): Position {
  return { at: map.indexOf("S"), stars: 0 };
}

export function starMask(map: string) {
  return Array.from(map).reduce(
    (mask, tile, i) => (tile === "*" ? mask | (1 << i) : mask),
    0,
  );
}

export function advance(map: string, prev: Position, move: Direction): Step {
  const n = map[prev.at] === "^" ? 2 : 1;
  const at = prev.at + offsets[move] * n;
  if (
    !map[at] ||
    map[at] === "#" ||
    (Math.abs(offsets[move]) === 1 &&
      Math.floor(at / size) !== Math.floor(prev.at / size))
  )
    return { ...prev, blocked: true };
  const stars = map[at] === "*" ? prev.stars | (1 << at) : prev.stars;
  return { at, stars, done: map[at] === "F" && stars === starMask(map) };
}

export function trace(map: string, { moves, loops }: Program): Step[] {
  const steps: Step[] = [start(map)];
  for (let i = 0; i < moves.length * loops; i++) {
    const step = advance(map, steps[i], moves[i % moves.length]);
    steps.push(step);
    if (step.done || step.blocked) break;
  }
  return steps;
}

// One visit per (tile, collected stars) pair, including return trips through the flag.
export function solve(map: string, from = start(map)) {
  const queue: { pos: Position; moves: Direction[] }[] = [
    { pos: from, moves: [] },
  ];
  const seen = new Set<number>();
  for (const { pos, moves } of queue) {
    const key = pos.at + size * size * pos.stars;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const move of directions) {
      const next = advance(map, pos, move);
      if (next.blocked) continue;
      const path = [...moves, move];
      if (next.done) return path;
      queue.push({ pos: next, moves: path });
    }
  }
}

export function placeTile(map: string, i: number, tile: Tile) {
  if (map[i] === "S" || map[i] === "F") return map;
  const cells = Array.from(map);
  if (tile === "S" || tile === "F") cells[cells.indexOf(tile)] = ".";
  if (tile === "*" && cells[i] !== "*" && map.split("*").length > 3) return map;
  cells[i] = cells[i] === tile ? "." : tile;
  return cells.join("");
}

export function newProgress(): Progress {
  return {
    index: 0,
    solved: [],
    island: "F...." + "....." + "..*.." + "....." + "....S",
    plans: Array.from({ length: workshop + 1 }, () => empty),
  };
}

export function isProgress(p: Progress) {
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i <= workshop;
  return (
    valid(p?.index) &&
    typeof p.island === "string" &&
    /^[SF.*#^]{25}$/.test(p.island) &&
    p.island.split("S").length === 2 &&
    p.island.split("F").length === 2 &&
    p.island.split("*").length <= 4 &&
    Array.isArray(p.solved) &&
    p.solved.every(valid) &&
    Array.isArray(p.plans) &&
    p.plans.length === workshop + 1 &&
    p.plans.every(
      (plan) =>
        Array.isArray(plan?.moves) &&
        plan.moves.length <= limit &&
        plan.moves.every((d: Direction) => directions.includes(d)) &&
        Number.isInteger(plan.loops) &&
        plan.loops >= 1 &&
        plan.loops <= 4,
    )
  );
}
