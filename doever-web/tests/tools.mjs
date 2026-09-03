import { test } from "node:test";
import assert from "node:assert/strict";
import { convert } from "../src/utils/units.ts";
import { clocks, restore } from "../src/utils/world.ts";
import { encode } from "../src/utils/qr.ts";
import { ink } from "../src/utils/color.ts";
test("单位推断与地区定义", () => {
  for (const [raw, to, result] of [
    ["180cm", "m", "1.8"],
    ["32°F", "°C", "0"],
    ["-40°C", "°F", "-40"],
    ["-459.67°F", "K", "0"],
    ["1亩", "m²", "666.666666666667"],
    ["1斤", "g", "500"],
    ["1TB", "GB", "1000"],
    ["1TiB", "GiB", "1024"],
    ["1e2Mbps", "MB/s", "12.5"],
    ["36km/h", "m/s", "10"],
    ["1gal", "L", "3.785411784"],
  ]) {
    assert.equal(
      convert(raw, "cm").rows.find((u) => u.id === to)?.result,
      result,
      raw,
    );
  }
});
test("拒绝不合理或不完整的输入", () => {
  for (const raw of [
    "",
    "1e",
    "-1K",
    "-273.16°C",
    "1e999",
    "2..4",
    "1xx",
    "0x12",
  ])
    assert.ok(convert(raw, "cm").error, raw);
});
test("跨年、夏令时跳时与四分之一时区", () => {
  const at = (s) => clocks(["纽约", "北京", "加德满都"], Date.parse(s));
  assert.equal(at("2026-03-08T06:59Z")[0].time, "01:59");
  assert.equal(at("2026-03-08T07:00Z")[0].time, "03:00");
  assert.equal(at("2026-11-01T06:00Z")[0].utc, "UTC-05:00");
  const rows = at("2026-12-31T18:30Z");
  assert.match(rows[0].date, /2026.12.31/);
  assert.match(rows[1].date, /2027.01.01/);
  assert.equal(rows[2].time, "00:15");
  assert.deepEqual(restore(["北京", "北京", "未知"]), ["北京"]);
});
test("二维码 UTF-8、静区及超长输入", () => {
  const q = encode(0, "你好😀", "");
  assert.equal(q.bytes, 10);
  assert.ok(q.dots.every((p) => p.every((i) => i >= 4 && i < q.size - 4)));
  assert.ok(encode(0, "码".repeat(201), "").error);
  assert.ok(encode(0, " ", "").error);
  assert.ok(encode(2, "abc", "").error);
});
test("墨色随背景变化", () => {
  assert.equal(ink("#000000"), "#ffffff");
  assert.equal(ink("#FFFFFF"), "#000000");
});
