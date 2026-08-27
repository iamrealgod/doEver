export function ink(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
  return y > 0.179 ? "#000000" : "#ffffff";
}
function hex(rgb: number[]) {
  return (
    "#" +
    rgb
      .map((x) => Math.round(x).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}
export function remix() {
  const hue = Math.random() * 6;
  return [
    [0, 0.45, 0.98],
    [0.5, 0.82, 0.96],
    [2, 0.45, 0.5],
    [2.2, 0.67, 0.28],
    [3.5, 0.55, 0.95],
  ].map(([offset, s, v]) =>
    hex(
      [5, 3, 1].map((i) => {
        const k = (hue + offset + i) % 6;
        return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
      }),
    ),
  );
}
// 按最大色差轴递归分箱，始终先拆分跨度最大的样本组。
export async function extract(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8388608)
    throw Error();
  const image = await createImageBitmap(file, {
    resizeWidth: 96,
    resizeHeight: 96,
  });
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  image.close();
  const data = ctx.getImageData(0, 0, 96, 96).data;
  const samples: number[][] = [];
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] > 128) samples.push([data[i], data[i + 1], data[i + 2]]);
  if (!samples.length) throw Error();
  function box(pixels: number[][]) {
    const ranges = [0, 1, 2].map((i) => {
      const values = pixels.map((p) => p[i]);
      return Math.max(...values) - Math.min(...values);
    });
    const range = Math.max(...ranges);
    return { pixels, range, axis: ranges.indexOf(range) };
  }
  const boxes = [box(samples)];
  while (boxes.length < 5) {
    boxes.sort((a, b) => b.range - a.range);
    const { pixels, range, axis } = boxes[0];
    if (!range) break;
    pixels.sort((a, b) => a[axis] - b[axis]);
    const cut = Math.floor(pixels.length / 2);
    boxes.splice(0, 1, box(pixels.slice(0, cut)), box(pixels.slice(cut)));
  }
  return boxes
    .map(({ pixels }) =>
      [0, 1, 2].map(
        (i) => pixels.reduce((s, p) => s + p[i], 0) / pixels.length,
      ),
    )
    .sort((a, b) => b[1] - a[1])
    .map(hex);
}
export function poster(c: HTMLCanvasElement, colors: string[]) {
  const ctx = c.getContext("2d")!;
  const [sky, sun, hill, land, lake] = colors;
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1600, 800);
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(1180, 354, 284, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.bezierCurveTo(720, 700, 810, 310, 1600, 430);
  ctx.lineTo(1600, 800);
  ctx.lineTo(0, 800);
  ctx.fill();
  ctx.fillStyle = lake;
  ctx.fillRect(0, 587, 1600, 213);
  ctx.fillStyle = land;
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.bezierCurveTo(580, 415, 740, 780, 1600, 714);
  ctx.lineTo(1600, 800);
  ctx.lineTo(0, 800);
  ctx.fill();
  ctx.fillStyle = ink(sky);
  ctx.font = "bold 32px monospace";
  ctx.fillText("DOEVER   /   COLOR STUDIES", 72, 96);
  ctx.font = "italic 212px Georgia, serif";
  ctx.fillText("Solstice", 56, 322);
  ctx.fillStyle = ink(land);
  ctx.font = "32px monospace";
  ctx.fillText(colors.join("  "), 72, 758);
}
