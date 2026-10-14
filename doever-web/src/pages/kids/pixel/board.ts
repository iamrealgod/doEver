import type { Artwork } from "@/utils/pixel";

function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawBead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  c: string,
) {
  dot(ctx, x, y + r * 0.08, r, "#14463555");
  dot(ctx, x, y, r, c);
  const shade = ctx.createLinearGradient(x, y - r, x, y + r);
  shade.addColorStop(0, "#ffffff99");
  shade.addColorStop(0.2, "#ffffff22");
  shade.addColorStop(0.5, "#ffffff00");
  shade.addColorStop(0.9, "#00000030");
  shade.addColorStop(1, "#1f373450");
  dot(ctx, x, y, r, shade);
  dot(ctx, x, y, r * 0.42, "#ffffff73");
  dot(ctx, x, y - r * 0.06, r * 0.39, "#27303599");
  dot(ctx, x, y + r * 0.04, r * 0.29, "#ecf8ef");
}

// Only repaint changed squares during a stroke. The backing size is a multiple
// of every board size, so narrow columns never get fractional canvas pixels.
export function renderBoard(
  canvas: HTMLCanvasElement,
  art: Artwork,
  beads: boolean,
  guide?: Artwork,
  previous?: string[],
) {
  const ctx = canvas.getContext("2d")!,
    unit = canvas.width / art.size;
  art.cells.forEach((color, i) => {
    if (previous && color === previous[i]) return;
    const x = (i % art.size) * unit,
      y = Math.floor(i / art.size) * unit;
    ctx.clearRect(x, y, unit, unit);
    const sample = guide?.cells[i];
    if (!color) {
      if (sample) {
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = sample;
        ctx.fillRect(x + 2, y + 2, unit - 4, unit - 4);
        ctx.strokeStyle = "#316354";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 3, y + 3, unit - 6, unit - 6);
        ctx.globalAlpha = 1;
      } else if (beads) {
        dot(ctx, x + unit / 2, y + unit * 0.52, unit * 0.14, "#b6d9cc");
        dot(ctx, x + unit / 2, y + unit * 0.48, unit * 0.13, "#d4ece4");
      }
    } else if (beads)
      drawBead(ctx, x + unit / 2, y + unit * 0.48, unit * 0.45, color);
    else {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, unit, unit);
    }
    if (guide && color && color.toLowerCase() !== sample) {
      dot(ctx, x + unit * 0.8, y + unit * 0.23, unit * 0.16, "#fff");
      dot(ctx, x + unit * 0.8, y + unit * 0.23, unit * 0.11, "#e55c34");
    }
  });
}
