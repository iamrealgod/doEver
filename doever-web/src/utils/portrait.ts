export type PhotoSize = { width: number; height: number };
export type PhotoPose = { x: number; y: number; zoom: number; turn: number };

export const photoSizes = [
  { name: "一寸", width: 295, height: 413, mm: "25 × 35" },
  { name: "二寸", width: 413, height: 579, mm: "35 × 49" },
  { name: "小一寸", width: 260, height: 378, mm: "22 × 32" },
  { name: "小二寸", width: 413, height: 531, mm: "35 × 45" },
  { name: "大一寸", width: 390, height: 567, mm: "33 × 48" },
];
export const photoColors = [
  { name: "原底", color: "" },
  { name: "白底", color: "#ffffff" },
  { name: "蓝底", color: "#438edb" },
  { name: "红底", color: "#d82930" },
  { name: "浅蓝", color: "#b5dbff" },
];
export const initialPose = { x: 0, y: 0, zoom: 1, turn: 0 };
export const defaultTolerance = 38;
export const sheetSize = { width: 1800, height: 1200 };

export function customPhotoSize(
  width: string,
  height: string,
): PhotoSize | null {
  if (
    ![width, height].every(
      (v) => /^\d{3,4}$/.test(v) && +v >= 100 && +v <= 1200,
    )
  )
    return null;
  if (+width > 2 * +height || +height > 2 * +width) return null;
  return { width: +width, height: +height };
}

function scaleToFill(source: PhotoSize, size: PhotoSize, turn: number) {
  const width = turn % 2 ? source.height : source.width;
  const height = turn % 2 ? source.width : source.height;
  return {
    width,
    height,
    scale: Math.max(size.width / width, size.height / height),
  };
}

// 位移以裁切框宽高为单位，预览和导出的构图一致。
export function fitPose(
  source: PhotoSize,
  size: PhotoSize,
  pose: PhotoPose,
): PhotoPose {
  const turn = ((Math.round(pose.turn) % 4) + 4) % 4;
  const zoom = Math.min(4, Math.max(1, pose.zoom));
  const { width, height, scale } = scaleToFill(source, size, turn);
  function clamp(offset: number, span: number, frame: number) {
    const room = ((span * scale * zoom) / frame - 1) / 2;
    return room > 1e-10 ? Math.min(room, Math.max(-room, offset)) : 0;
  }
  return {
    x: clamp(pose.x, width, size.width),
    y: clamp(pose.y, height, size.height),
    zoom,
    turn,
  };
}

// 用上方两角的各通道中位数估计底色，降低发丝和压缩噪点的影响。
function backdrop({ data, width, height }: ImageData) {
  const step = Math.max(1, Math.floor(Math.min(width, height) / 200));
  return [0, 1, 2].map((channel) => {
    const values: number[] = [];
    for (let y = 0; y < height * 0.08; y += step) {
      for (let x = 0; x < width * 0.1; x += step) {
        values.push(
          data[(y * width + x) * 4 + channel],
          data[((y + 1) * width - 1 - x) * 4 + channel],
        );
      }
    }
    return values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  });
}

// 仅替换与上边、两侧上半部四连通的相近色。色偏比亮度变化更容易误伤肤色。
export function replaceBackdrop(
  image: ImageData,
  color: string,
  tolerance: number,
) {
  const { data, width, height } = image;
  const [r, g, b] = backdrop(image);
  const rgb = parseInt(color.slice(1), 16);
  const limit = Math.max(5, Math.min(tolerance, 100));
  // 0 未访问，1 前景，2 纹理边界，3 可以继续扩展的背景。
  const mask = new Uint8Array(width * height);
  const queue = new Uint32Array(mask.length);
  let tail = 0;
  function distance(i: number) {
    const dr = data[i] - r,
      dg = data[i + 1] - g,
      db = data[i + 2] - b;
    const high = Math.max(dr, dg, db),
      low = Math.min(dr, dg, db);
    return Math.max(high * 0.56, -low * 0.56, (high - low) * 2.3);
  }
  function visit(index: number) {
    if (mask[index]) return;
    mask[index] = 1;
    const i = index * 4;
    if (distance(i) >= limit) return;
    // 渐变背景容许缓慢的明暗变化，衣物纹理和硬边会阻止继续扩展。
    let variation = 0;
    const y = Math.floor(index / width),
      x = index % width;
    for (
      let row = Math.max(0, y - 1);
      row <= Math.min(height - 1, y + 1);
      row++
    ) {
      for (
        let col = Math.max(0, x - 1);
        col <= Math.min(width - 1, x + 1);
        col++
      ) {
        const delta = Math.abs(data[(row * width + col) * 4 + 1] - data[i + 1]);
        if (delta <= limit * 1.8) variation += Math.min(delta, limit * 0.48);
      }
    }
    if (variation > limit * 0.75) {
      mask[index] = 2;
      return;
    }
    queue[tail++] = index;
    mask[index] = 3;
  }
  for (let x = 0; x < width; x++) visit(x);
  for (let y = 1; y < height / 2; y++) {
    visit(y * width);
    visit((y + 1) * width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const p = queue[head];
    if (p % width) visit(p - 1);
    if (p % width < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p + width < mask.length) visit(p + width);
  }
  // 仅向相邻的纹理边界扩展一个像素，避免吞掉整片同色衣服。
  for (let index = 0; index < mask.length; index++) {
    if (mask[index] !== 2) continue;
    if (
      (index % width && mask[index - 1] === 3) ||
      (index % width < width - 1 && mask[index + 1] === 3) ||
      mask[index - width] === 3 ||
      mask[index + width] === 3
    )
      queue[tail++] = index;
  }
  for (let n = 0; n < tail; n++) {
    const i = queue[n] * 4;
    const amount = Math.min(1, (limit - distance(i)) / (limit * 0.25));
    data[i] += ((rgb >> 16) - data[i]) * amount;
    data[i + 1] += (((rgb >> 8) & 255) - data[i + 1]) * amount;
    data[i + 2] += ((rgb & 255) - data[i + 2]) * amount;
  }
  return tail / mask.length;
}

export function paintPortrait(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource & PhotoSize,
  size: PhotoSize,
  pose: PhotoPose,
  color = "",
  tolerance = defaultTolerance,
) {
  const { x, y, zoom, turn } = fitPose(source, size, pose);
  const scale = scaleToFill(source, size, turn).scale * zoom;
  const w = source.width * scale,
    h = source.height * scale;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.save();
  try {
    ctx.translate(size.width * (0.5 + x), size.height * (0.5 + y));
    ctx.rotate((turn * Math.PI) / 2);
    ctx.drawImage(source, -w / 2, -h / 2, w, h);
  } finally {
    ctx.restore();
  }
  if (!color) return 0;
  const image = ctx.getImageData(0, 0, size.width, size.height);
  const ratio = replaceBackdrop(image, color, tolerance);
  ctx.putImageData(image, 0, 0);
  return ratio;
}

// 6 寸横向相纸。统一朝向便于直线裁切，保留 16 px 的裁切间距。
export function photoLayout(size: PhotoSize) {
  const gap = 16;
  function grid(rotated: boolean) {
    const w = rotated ? size.height : size.width;
    const h = rotated ? size.width : size.height;
    const cols = Math.floor(sheetSize.width / (w + gap));
    const rows = Math.max(1, Math.floor(sheetSize.height / (h + gap)));
    const left = Math.floor((sheetSize.width - cols * (w + gap) + gap) / 2);
    const top = Math.floor((sheetSize.height - rows * (h + gap) + gap) / 2);
    return Array.from({ length: rows * cols }, (_, i) => ({
      x: left + (i % cols) * (w + gap),
      y: top + Math.floor(i / cols) * (h + gap),
      rotated,
    }));
  }
  const upright = grid(false),
    sideways = grid(true);
  return upright.length >= sideways.length ? upright : sideways;
}

export function paintSheet(
  ctx: CanvasRenderingContext2D,
  portrait: CanvasImageSource & PhotoSize,
) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, sheetSize.width, sheetSize.height);
  ctx.fillStyle = "#737373";
  for (const { x, y, rotated } of photoLayout(portrait)) {
    const w = rotated ? portrait.height : portrait.width;
    const h = rotated ? portrait.width : portrait.height;
    ctx.save();
    try {
      ctx.translate(rotated ? x + w : x, y);
      if (rotated) ctx.rotate(Math.PI / 2);
      ctx.drawImage(portrait, 0, 0, portrait.width, portrait.height);
    } finally {
      ctx.restore();
    }
    for (const edge of [x, x + w - 1]) {
      ctx.fillRect(edge, y - 7, 1, 5);
      ctx.fillRect(edge, y + h + 2, 1, 5);
    }
    for (const edge of [y, y + h - 1]) {
      ctx.fillRect(x - 7, edge, 5, 1);
      ctx.fillRect(x + w + 2, edge, 5, 1);
    }
  }
}
