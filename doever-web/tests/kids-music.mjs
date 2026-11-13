import test from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  paint,
  patterns,
  blank,
  isSong,
  duration,
  sameSong,
} from "../src/pages/kids/music/score.ts";
test("快速划过连续音格，回擦相同轨迹不影响鼓点", () => {
  const original = blank().fill(128);
  const diagonal = paint(original, 0, 54, true);
  assert.deepEqual(diagonal, [129, 130, 132, 136, 144, 160, 192, 128]);
  assert.deepEqual(paint(diagonal, 54, 0, false), original);
  assert.deepEqual(paint(blank(), 7, 0, true), blank().fill(1));
});
test("乐谱格式、速度边界、重复与多段", () => {
  for (const p of patterns) assert(isSong({ ...demo, bars: [p.bar] }));
  assert.equal(duration(demo) * 8, 2.4);
  assert(!isSong({ ...demo, tempo: 0 }));
  assert(!isSong({ ...demo, bars: [blank().fill(256)] }));
  assert(!sameSong(demo, { ...demo, bars: [...demo.bars, blank()] }));
  assert(isSong({ ...demo, bars: [...demo.bars, blank()] }));
  assert(!isSong({ ...demo, bars: [blank(), blank(), blank()] }));
});
