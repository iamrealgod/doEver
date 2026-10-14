export type Artwork = { size: number; cells: string[]; guide?: string };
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
    ) {
      const result: Artwork = { size: art.size, cells: art.cells };
      if (patterns.some((p) => p.name === art.guide && p.art.size === art.size))
        result.guide = art.guide;
      return result;
    }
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
  guide?: Artwork,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(from.x + (dx * i) / steps),
      y = Math.round(from.y + (dy * i) / steps);
    const index = y * size + x;
    if (guide) {
      if (guide.cells[index]) cells[index] = guide.cells[index];
    } else {
      cells[index] = color;
      if (mirror) cells[y * size + size - 1 - x] = color;
    }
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
  {
    name: "爱心",
    rows: [
      "........",
      ".22..22.",
      "23322222",
      "23222222",
      ".222222.",
      "..2222..",
      "...22...",
      "........",
    ],
  },
  {
    name: "冰棍",
    rows: [
      "..8888..",
      ".818888.",
      ".818888.",
      ".833333.",
      ".333333.",
      ".222222.",
      "...55...",
      "...55...",
    ],
  },
  {
    name: "小星星",
    rows: [
      "................",
      ".......44.......",
      "......4444......",
      "......4444......",
      ".....444444.....",
      ".44444444444444.",
      ".44444444444444.",
      "..444044440444..",
      "...4404444044...",
      "....44344344....",
      "....44444444....",
      "...4444444444...",
      "...4444..4444...",
      "...44......44...",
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

export function progress(art: Artwork, guide: Artwork) {
  let total = 0,
    matched = 0,
    extras = 0;
  guide.cells.forEach((c, i) => {
    if (c) {
      total++;
      if (c === art.cells[i].toLowerCase()) matched++;
    } else if (art.cells[i]) extras++;
  });
  return { total, matched, extras, complete: matched === total && !extras };
}

export function beadList(art: Artwork) {
  const counts = new Map<string, number>();
  for (const value of art.cells) {
    if (!value) continue;
    const c = value.toUpperCase();
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts].map(([color, count], i) => ({ color, count, id: i + 1 }));
}

// Vector grid and a numbered key keep similar colours readable on paper.
export function diagram(art: Artwork) {
  const colors = beadList(art);
  const lookup = new Map(colors.map((c) => [c.color, c.id]));
  const n = art.size,
    step = 960 / n;
  const pieces = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 ' +
      (1230 + Math.ceil(colors.length / 4) * 54) +
      '" font-family="sans-serif" text-anchor="middle" fill="#183437">',
    '<rect width="100%" height="100%" fill="white" />',
    '<text x="560" y="56" font-weight="bold" font-size="34">DoEver · 拼豆图纸　' +
      n +
      " × " +
      n +
      "　共 " +
      art.cells.filter(Boolean).length +
      " 颗</text>",
    '<g transform="translate(80 136)" font-size="19">',
  ];
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * step;
    pieces.push(
      '<text x="' +
        x +
        '" y="-16">' +
        (i + 1) +
        '</text><text x="-30" y="' +
        (x + 6) +
        '">' +
        (i + 1) +
        "</text>",
    );
  }
  art.cells.forEach((value, i) => {
    if (!value) return;
    const c = value.toUpperCase(),
      id = lookup.get(c)!;
    const x = (i % n) * step,
      y = Math.floor(i / n) * step;
    const dark =
      [1, 3, 5].reduce(
        (sum, pos, j) =>
          sum + parseInt(c.slice(pos, pos + 2), 16) * [0.299, 0.587, 0.114][j],
        0,
      ) < 138;
    const font = Math.min(
      30,
      step * (id >= 1000 ? 0.32 : id >= 100 ? 0.43 : 0.55),
    );
    pieces.push(
      '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        step +
        '" height="' +
        step +
        '" fill="' +
        c +
        '"/><text x="' +
        (x + step / 2) +
        '" y="' +
        (y + step / 2 + font * 0.34) +
        '" font-size="' +
        font +
        '" fill="' +
        (dark ? "white" : "black") +
        '">' +
        id +
        "</text>",
    );
  });
  for (let i = 0; i <= n; i++) {
    const p = i * step;
    pieces.push(
      '<path d="M0 ' +
        p +
        "h960M" +
        p +
        ' 0v960" stroke="' +
        (i % 4 ? "#889796" : "#273f42") +
        '" stroke-width="' +
        (i % 4 ? 1 : 2) +
        '"/>',
    );
  }
  pieces.push(
    '</g><g font-size="22" text-anchor="start"><text x="80" y="1154">色号　 ·　参考色值　 ·　数量（颗）</text>',
  );
  colors.forEach(({ color, count, id }, i) => {
    pieces.push(
      '<g transform="translate(' +
        (80 + (i % 4) * 246) +
        " " +
        (1200 + Math.floor(i / 4) * 54) +
        ')"><rect y="-22" width="28" height="28" fill="' +
        color +
        '" stroke="#888"/><text x="34">' +
        id +
        '</text><text x="94">' +
        color +
        '</text><text x="200">' +
        count +
        "</text></g>",
    );
  });
  return pieces.join("") + "</g></svg>";
}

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
