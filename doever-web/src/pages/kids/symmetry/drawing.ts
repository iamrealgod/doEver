import type { Drawing, Mode, Point, Stroke, Trail } from "./types";

export const palette = [
  ["蜂蜜黄", "#ffda62"],
  ["珊瑚红", "#ff786a"],
  ["桃花粉", "#ff97da"],
  ["紫罗兰", "#be9cff"],
  ["晴空蓝", "#6fbcff"],
  ["薄荷青", "#54e9d8"],
  ["新叶绿", "#c4f588"],
  ["月光白", "#fffef3"],
];
export const maxPoints = 24000;
export const maxStrokes = 512;
export const trails: Trail[] = [
  {
    title: "爱心",
    mode: "mirror",
    count: 4,
    stars: [
      [0, 323],
      [294, 24],
      [294, -166],
      [142, -255],
      [0, -122],
    ],
  },
  {
    title: "风车",
    mode: "rotate",
    count: 4,
    stars: [
      [0, 0],
      [0, -378],
      [215, -378],
      [110, -196],
      [0, 0],
    ],
  },
  {
    title: "雪花",
    mode: "kaleidoscope",
    count: 6,
    stars: [
      [0, -433],
      [0, -278],
      [125, -381],
      [0, -278],
      [0, -141],
      [107, -186],
      [0, 0],
    ],
  },
];

export function welcome(): Drawing {
  const strokes: Stroke[] = [];
  function line(index: number, width: number, ...coords: [number, number][]) {
    strokes.push({
      ink: palette[index][1],
      width,
      points: coords.map(([x, y]) => [x, y, 10]),
    });
  }
  line(5, 14, [0, -434], [55, -344], [79, -271], [68, -200], [0, -93]);
  line(4, 12, [33, -187], [12, -268], [0, -331]);
  line(1, 20, [0, -368]);
  line(0, 12, [0, -100], [161, -263], [226, -226]);
  line(0, 12, [193, -334], [179, -278]);
  line(2, 20, [175, -303]);
  line(2, 14, [0, -86], [78, -153], [119, -153], [102, -93], [0, -86]);
  line(2, 27, [0, -230]);
  line(0, 18, [0, -58], [38, -67]);
  line(0, 36, [0, 0]);
  line(7, 20, [224, -388]);
  line(7, 13, [117, -334]);
  return { mode: "kaleidoscope", count: 6, strokes };
}

// 1024 × 1024 画纸，原点在中心。每个副本先左右翻折，再绕中心旋转。
export function copies(mode: Mode, count: number) {
  const result = [];
  for (let i = 0; i < (mode === "mirror" ? 1 : count); i++) {
    const angle = (i * 2 * Math.PI) / count;
    const cos = Math.cos(angle),
      sin = Math.sin(angle);
    result.push([cos, sin, -sin, cos] as const);
    if (mode !== "rotate") result.push([-cos, -sin, -sin, cos] as const);
  }
  return result;
}

export function inkStroke(
  ctx: CanvasRenderingContext2D,
  drawing: Drawing,
  stroke: Stroke,
  start = 0,
) {
  const { points, ink, width } = stroke;
  const scale = ctx.canvas.width / 1024;
  const transforms = copies(drawing.mode, drawing.count);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.globalCompositeOperation = ink ? "source-over" : "destination-out";
  ctx.strokeStyle = ctx.fillStyle = ink || "#000";
  for (const [a, b, c, d] of transforms) {
    ctx.setTransform(
      a * scale,
      b * scale,
      c * scale,
      d * scale,
      512 * scale,
      512 * scale,
    );
    if (!start && points.length === 1) {
      ctx.beginPath();
      ctx.arc(
        points[0][0],
        points[0][1],
        (width * points[0][2]) / 20,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    // 只追加本帧的新线段，压力相同的连续线段合并描边。
    for (let i = Math.max(start, 1); i < points.length;) {
      const p = points[i][2];
      ctx.lineWidth = (width * p) / 10;
      ctx.beginPath();
      ctx.moveTo(points[i - 1][0], points[i - 1][1]);
      while (i < points.length && points[i][2] === p) {
        ctx.lineTo(points[i][0], points[i][1]);
        i++;
      }
      ctx.stroke();
    }
  }
  ctx.resetTransform();
  ctx.globalCompositeOperation = "source-over";
}

export function render(canvas: HTMLCanvasElement, drawing: Drawing) {
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const s of drawing.strokes) inkStroke(ctx, drawing, s);
}

export function trailStroke(
  drawing: Drawing,
  ink: string,
  width: number,
): Stroke {
  const stars = trails[drawing.trail!].stars;
  const index = drawing.strokes.length;
  const last = stars[index - 1];
  const next = stars[index];
  const points: Point[] = [[...next, 10]];
  if (last) points.unshift([...last, 10]);
  return { ink, width, points };
}

export function reaches(
  from: Point,
  to: Point,
  [x, y]: [number, number],
  radius: number,
) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1];
  const t = Math.min(
    1,
    Math.max(
      0,
      ((x - from[0]) * dx + (y - from[1]) * dy) / (dx * dx + dy * dy || 1),
    ),
  );
  return Math.hypot(x - from[0] - t * dx, y - from[1] - t * dy) <= radius;
}

export function isDrawing(value: unknown): value is Drawing {
  if (!value || typeof value !== "object") return false;
  const v = value as Drawing;
  let total = 0;
  if (
    !["mirror", "rotate", "kaleidoscope"].includes(v.mode) ||
    !Number.isInteger(v.count) ||
    v.count < 2 ||
    v.count > 12 ||
    !Array.isArray(v.strokes) ||
    v.strokes.length > maxStrokes
  )
    return false;
  if (v.trail !== undefined) {
    const trail = trails[v.trail];
    if (
      !Number.isInteger(v.trail) ||
      !trail ||
      v.count !== trail.count ||
      v.mode !== trail.mode ||
      v.strokes.length >= trail.stars.length
    )
      return false;
  }
  return v.strokes.every((s) => {
    if (
      !s ||
      !Number.isInteger(s.width) ||
      s.width < 1 ||
      s.width > 64 ||
      typeof s.ink !== "string" ||
      (s.ink && !/^#[\da-f]{6}$/i.test(s.ink)) ||
      !Array.isArray(s.points) ||
      !s.points.length
    )
      return false;
    total += s.points.length;
    return (
      total <= maxPoints &&
      s.points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 3 &&
          p.every(Number.isInteger) &&
          Math.abs(p[0]) <= 1024 &&
          Math.abs(p[1]) <= 1024 &&
          p[2] >= 1 &&
          p[2] <= 16,
      )
    );
  });
}
