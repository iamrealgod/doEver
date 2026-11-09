import assert from "node:assert/strict";
import test from "node:test";
import {
  compress,
  fitQuality,
  formatBytes,
  saving,
} from "../src/utils/compress.ts";

const source = { width: 2400, height: 1600 };

test("已达标的小图片不为填满目标体积而增大，也不额外缩图", async () => {
  const encode = async (w, h, q) => ({ size: q * 1024 });
  const result = await compress(
    { ...source, size: 64 * 1024 },
    { limitKB: 200 },
    encode,
  );
  assert.equal(result.quality, 64);
  const tiny = await compress(
    { ...source, size: 512 },
    { limitKB: 200 },
    encode,
  );
  assert.equal(tiny.quality, 46);
  assert.equal(tiny.width, source.width);
});

test("体积模式使用实测字节，达标的最高画质和返回文件对应", async () => {
  const files = [];
  const result = await compress(source, { limitKB: 50 }, async (w, h, q) => {
    const file = { size: 1024 * (q - 13) };
    files.push(file);
    return file;
  });
  assert.equal(result.quality, 63);
  assert.equal(result.file.size, 51200);
  assert.ok(files.includes(result.file));
  assert.ok(files.length <= 7);
  assert.equal(result.width, source.width);
  assert.equal(result.height, source.height);
});

test("质量下限仍超标则等比缩图，直到实测达标", async () => {
  const result = await compress(
    source,
    { limitKB: 5, maxEdge: 1200 },
    async (w, h, q) => ({
      size: 650 + Math.ceil((w * h * q) / 180),
    }),
  );
  assert.ok(result.width < 1200 && result.width > 32);
  assert.ok(Math.abs(result.width / 1.5 - result.height) <= 0.5);
  assert.ok(result.file.size <= 5120);
  assert.ok(result.quality >= 46);
});

test("固定画质只编码一次，限制长边不放大小图，极细图片至少一像素", async () => {
  let calls = 0;
  for (const [width, height, maxEdge, w, h] of [
    [300, 500, 300, 180, 300],
    [7680, 1, 160, 160, 1],
    [100, 100, 1024, 100, 100],
    [1000, 500, 0, 1000, 500],
  ]) {
    await compress(
      { width, height },
      { quality: 77, maxEdge },
      async (...args) => {
        calls++;
        assert.deepEqual(args, [w, h, 77]);
        return { size: 1200 };
      },
    );
  }
  assert.equal(calls, 4);
});

test("固定像素导出只降低画质，超过极限给出提示", async () => {
  const encode = async (q) => ({ size: 1024 + 128 * q });
  assert.equal((await fitQuality(5, encode)).quality, 32);
  assert.equal((await fitQuality(200, encode)).quality, 95);
  await assert.rejects(fitQuality(1, encode), /像素/);
});

test("参数越界、编码器出错、空文件及恒超限不会误报成功", async () => {
  for (const options of [
    {},
    { limitKB: 20481 },
    { limitKB: NaN },
    { limitKB: 0 },
    { quality: 61.5 },
    { quality: 101 },
    { quality: 0 },
    { quality: 40, limitKB: 1 },
    { quality: 40, maxEdge: -1 },
  ])
    await assert.rejects(
      compress(source, options, async () => ({ size: 10 })),
      /请输入|固定画质|长边/,
    );
  await assert.rejects(
    compress({ width: 0, height: 20 }, { quality: 90 }, async () => ({
      size: 5,
    })),
    /尺寸/,
  );
  await assert.rejects(
    compress(source, { limitKB: 1 }, async () => ({ size: 0 })),
    /成品/,
  );
  await assert.rejects(
    compress(source, { limitKB: 1 }, async () => ({ size: 2000 })),
    /上限/,
  );
  await assert.rejects(
    compress(source, { limitKB: 20 }, async () => {
      throw new Error("编码失败");
    }),
    /编码失败/,
  );
});

test("大小和节省比例按实际结果标注，提示反向增大", () => {
  assert.equal(formatBytes(1023), "1023 B");
  assert.equal(formatBytes(1280), "1.3 KB");
  assert.equal(formatBytes(2 ** 20), "1 MB");
  assert.equal(saving(1024, 896), "省 12.5%");
  assert.equal(saving(1024, 2048), "增 100%");
  assert.equal(saving(1024, 1024), "体积不变");
});
