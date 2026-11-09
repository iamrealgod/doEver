export function formatBytes(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 ** 2) return +(bytes / 1024).toFixed(1) + " KB";
  return +(bytes / 1024 ** 2).toFixed(2) + " MB";
}

export function saving(before: number, after: number) {
  if (before === after) return "体积不变";
  const ratio = (Math.abs(before - after) / before) * 100;
  return (
    (before > after ? "省 " : "增 ") +
    (ratio < 0.1 ? "<0.1" : +ratio.toFixed(1)) +
    "%"
  );
}

function byteLimit(kb: number) {
  if (!Number.isInteger(kb) || kb < 1 || kb > 20480)
    throw new Error("请输入 1–20480 之间的整数 KB");
  return kb * 1024;
}

function measured<T extends { size: number }>(file: T, quality: number) {
  if (!Number.isSafeInteger(file.size) || file.size < 1)
    throw new Error("无法读取成品大小，请重试");
  return { file, quality };
}

// 始终保留实测达标的文件。相同画质重新编码的字节数可能有差异。
async function refine<T extends { size: number }>(
  limit: number,
  encode: (quality: number) => Promise<T>,
  best: { quality: number; file: T },
) {
  let upper = 95;
  while (best.quality < upper) {
    const q = Math.ceil((best.quality + upper) / 2);
    const next = measured(await encode(q), q);
    if (next.file.size <= limit) best = next;
    else upper = q - 1;
  }
  return best;
}

// 证件照等严格像素场景只调画质。
export async function fitQuality<T extends { size: number }>(
  limitKB: number,
  encode: (quality: number) => Promise<T>,
) {
  const limit = byteLimit(limitKB);
  const smallest = measured(await encode(1), 1);
  if (smallest.file.size > limit)
    throw new Error("当前像素下无法达到体积要求，请提高 KB 上限");
  return refine(limit, encode, smallest);
}

export async function compress<T extends { size: number }>(
  source: { width: number; height: number; size?: number },
  {
    limitKB,
    quality,
    maxEdge = 0,
  }: {
    limitKB?: number;
    quality?: number;
    maxEdge?: number;
  },
  encode: (width: number, height: number, quality: number) => Promise<T>,
) {
  if (
    ![source.width, source.height].every(
      (x) => Number.isSafeInteger(x) && x > 0,
    )
  )
    throw new Error("图片尺寸无效，请更换图片");
  if (!Number.isSafeInteger(maxEdge) || maxEdge < 0)
    throw new Error("长边限制应为正整数，或选不限");
  const longest = Math.max(source.width, source.height);
  let edge = Math.min(maxEdge || longest, longest);
  const size = () => ({
    width: Math.max(1, Math.round((source.width * edge) / longest)),
    height: Math.max(1, Math.round((source.height * edge) / longest)),
  });
  if (quality !== undefined) {
    if (
      limitKB !== undefined ||
      !Number.isInteger(quality) ||
      quality < 1 ||
      quality > 100
    )
      throw new Error("固定画质请单独设置 1–100 之间的整数");
    const { width, height } = size();
    return {
      width,
      height,
      ...measured(await encode(width, height, quality), quality),
    };
  }
  const limit = byteLimit(limitKB ?? 0);
  // 先试可接受的画质下限，仍超标时按面积估算缩放，避免反复解码。
  for (let step = 0; step < 9; step++) {
    const { width, height } = size();
    const trial = (q: number) => encode(width, height, q);
    const floor = edge > 32 ? 46 : 1;
    const low = measured(await trial(floor), floor);
    if (low.file.size <= limit) {
      // 原图已达标时避免仅为用满预算而放大文件。
      const budget = Math.min(
        limit,
        Math.max(source.size ?? limit, low.file.size),
      );
      return { width, height, ...(await refine(budget, trial, low)) };
    }
    if (edge <= 32) break;
    const ratio = Math.min(0.9, Math.sqrt(limit / low.file.size) * 0.95);
    edge = Math.max(32, Math.floor(edge * ratio));
  }
  throw new Error("无法压到指定体积，请提高 KB 上限或降低长边限制");
}
