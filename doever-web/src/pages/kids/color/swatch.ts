import { download } from "@/utils/output";
import { counts, mix, paints } from "./mix";
import type { Recipe } from "./types";
export async function swatch(drops: Recipe) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d")!,
    tint = mix(drops)!.toString();
  ctx.fillStyle = "#fffdf2";
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = tint;
  ctx.fillRect(44, 44, 992, 614);
  ctx.fillStyle = "#313552";
  ctx.font = "bold 58px sans-serif";
  ctx.fillText(tint, 58, 756);
  ctx.font = "bold 36px sans-serif";
  ctx.fillText("色彩魔法实验室", 760, 752);
  const formula = counts(drops);
  const ids = formula.map((_, id) => id).filter((id) => formula[id]);
  ctx.textAlign = "center";
  ctx.strokeStyle = "#555773";
  ctx.lineWidth = 3;
  ids.forEach((id, i) => {
    const x = 540 + (i - (ids.length - 1) / 2) * 136;
    ctx.fillStyle = paints[id][1];
    ctx.beginPath();
    ctx.arc(x, 860, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#313552";
    ctx.font = "bold 29px sans-serif";
    ctx.fillText(paints[id][0] + " × " + formula[id], x, 961);
  });
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve),
  );
  if (!blob) throw Error("PNG");
  download(blob, "配方-" + tint.slice(1) + ".png");
}
