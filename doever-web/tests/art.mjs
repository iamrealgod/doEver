import assert from "node:assert/strict";
import test from "node:test";
import {
  blank,
  paint,
  flood,
  readDraft,
  patterns,
} from "../src/utils/pixel.ts";
import { localDate, validTemperature } from "../src/utils/weather.ts";

test("跨格拖动可连续补线，镜像擦除不会多擦相邻格", () => {
  const art = blank(8);
  const a = { x: 1, y: 0 },
    b = { x: 3, y: 7 };
  paint(art, a, b, "#102030", true);
  for (let y = 0; y < 8; y++) {
    const row = art.cells.slice(y * 8, (y + 1) * 8);
    assert.equal(row.filter(Boolean).length, 2);
    assert.deepEqual(row, [...row].reverse());
  }
  paint(art, b, a, "", true);
  assert.equal(art.cells.filter(Boolean).length, 0);
});

test("填色遵守四连通，禁止跨行绕回或跨对角", () => {
  const art = blank(8);
  for (const i of [7, 8, 14, 15]) art.cells[i] = "#234567";
  flood(art, { x: 0, y: 1 }, "#111111");
  assert.deepEqual(art.cells.slice(7, 9), ["#234567", "#111111"]);
  flood(art, { x: 7, y: 0 }, "");
  flood(art, { x: 7, y: 0 }, "");
  assert.equal(art.cells.filter(Boolean).length, 1);
});

test("图案可原样恢复，损坏的草稿被忽略", () => {
  for (const { art } of patterns)
    assert.deepEqual(readDraft(JSON.stringify(art)), art);
  for (const value of [
    null,
    "{",
    "[]",
    '{"size":8,"cells":[]}',
    JSON.stringify({ size: 8, cells: Array(64).fill("red") }),
  ])
    assert.equal(readDraft(value), undefined);
});

test("明信片日期按本地日历，气温可省略或精确至十分位", () => {
  assert.equal(localDate(new Date(2024, 1, 29, 0, 1)), "2024-02-29");
  for (const t of ["", "0", "-100", " +100 ", "-3.8", "9.5"])
    assert.equal(validTemperature(t), true);
  for (const t of [
    "-",
    "-100.1",
    "101",
    "36..5",
    "2.33",
    "0x10",
    "1e2",
    "12°C",
  ])
    assert.equal(validTemperature(t), false);
});
