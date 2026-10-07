export type Artwork = { size: number; cells: string[] };
export type Cell = { x: number; y: number };
export function blank(size: number): Artwork {
  return { size, cells: Array(size * size).fill("") };
}

export function readDraft(raw: string | null) {
  if (!raw) return;
  try {
    const art = JSON.parse(raw);
    if (
      [8, 16, 32].includes(art?.size) &&
      Array.isArray(art.cells) &&
      art.cells.length === art.size ** 2 &&
      art.cells.every(
        (c: unknown) =>
          typeof c === "string" && (!c || /^#[0-9a-f]{6}$/i.test(c)),
      )
    )
      return art as Artwork;
  } catch {
    return;
  }
}

// One stroke can span several cells between pointer events.
export function paint(
  { cells, size }: Artwork,
  from: Cell,
  to: Cell,
  color: string,
  mirror: boolean,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(from.x + (dx * i) / steps),
      y = Math.round(from.y + (dy * i) / steps);
    cells[y * size + x] = color;
    if (mirror) cells[y * size + size - 1 - x] = color;
  }
}

export function flood({ cells, size }: Artwork, { x, y }: Cell, color: string) {
  const start = y * size + x,
    original = cells[start];
  if (original === color) return;
  const stack = [start];
  while (stack.length) {
    const index = stack.pop()!;
    if (cells[index] !== original) continue;
    cells[index] = color;
    if (index % size) stack.push(index - 1);
    if (index % size !== size - 1) stack.push(index + 1);
    if (index >= size) stack.push(index - size);
    if (index + size < cells.length) stack.push(index + size);
  }
}

export const swatches = [
  "#182c32",
  "#ffffff",
  "#fc5b2c",
  "#ff9987",
  "#ffd443",
  "#ffedbd",
  "#97d759",
  "#218670",
  "#62ccff",
  "#3652c4",
  "#b397ff",
  "#db5f97",
];

export const patterns = [
  {
    name: "小青蛙",
    rows: [
      "..........3.3...",
      "....00...33433..",
      "...0660.063330..",
      "..061160661160..",
      "..010016610010..",
      "..010016610010..",
      ".06666666666660.",
      ".06336600663360.",
      "..066666666660..",
      "...0655555560...",
      "..060555555060..",
      "..060555555060..",
      "..066055550660..",
      "...0000000000...",
      "................",
      "................",
    ],
  },
  {
    name: "郁金香",
    rows: [
      "................",
      "....2..22..2....",
      "....22333222....",
      "....22333222....",
      "....23233222....",
      "....23332222....",
      ".....322222.....",
      "......2222......",
      "..77...7....66..",
      "..777..7...666..",
      "...777.7..666...",
      "....7777.666....",
      ".....777666.....",
      ".......76.......",
      ".......7........",
      "................",
    ],
  },
  {
    name: "橘子",
    rows: [
      "................",
      ".....77....0....",
      "......777.0.....",
      "........70......",
      ".....222222.....",
      "...2222222222...",
      "..223322222222..",
      "..231322222222..",
      "..233222222222..",
      "..222222222222..",
      "..222222222222..",
      "...2222222222...",
      "....22222222....",
      "......2222......",
      "................",
      "................",
    ],
  },
].map(({ name, rows }) => ({
  name,
  art: {
    size: rows.length,
    cells: [...rows.join("")].map((c) => swatches[Number(c)] || ""),
  },
}));

export function renderPixels(canvas: HTMLCanvasElement, art: Artwork) {
  const ctx = canvas.getContext("2d")!,
    unit = canvas.width / art.size;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  art.cells.forEach((color, i) => {
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(
      (i % art.size) * unit,
      Math.floor(i / art.size) * unit,
      unit,
      unit,
    );
  });
}
