import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copies,
  isDrawing,
  maxPoints,
  maxStrokes,
  reaches,
  trails,
  trailStroke,
  welcome,
} from "../src/pages/kids/symmetry/drawing.ts";

test("镜像、旋转和万花筒保持半径，旁轴笔迹不会重叠", () => {
  for (const [mode, count, expected] of [
    ["mirror", 6, 2],
    ["rotate", 4, 4],
    ["kaleidoscope", 12, 24],
  ]) {
    const results = copies(mode, count).map(([a, b, c, d]) => {
      const x = 17 * a + 83 * c,
        y = 17 * b + 83 * d;
      assert.ok(Math.abs(Math.hypot(x, y) - Math.hypot(17, 83)) < 1e-8);
      return [Math.round(x), Math.round(y)].join(",");
    });
    assert.equal(results.length, expected);
    assert.equal(new Set(results).size, expected);
    if (mode === "mirror") assert.deepEqual(results, ["17,83", "-17,83"]);
    if (mode === "rotate")
      assert.deepEqual(results, ["17,83", "-83,17", "-17,-83", "83,-17"]);
  }
});

test("轻点或快速划过星点都能命中，延长线不误触", () => {
  assert.ok(reaches([0, 0, 10], [0, 0, 10], [3, 4], 5));
  assert.ok(reaches([-100, 0, 10], [100, 0, 10], [0, 24], 24));
  assert.equal(reaches([0, 0, 10], [100, 0, 10], [150, 0], 24), false);
});

test("连星挑战分步保存，连线无断点，完成后可以继续自由画", () => {
  trails.forEach(({ mode, count, stars }, trail) => {
    const drawing = { mode, count, strokes: [], trail };
    stars.forEach(([x, y], i) => {
      assert.ok(isDrawing(drawing));
      assert.ok(Math.hypot(x, y) < 512);
      const s = trailStroke(drawing, "#ff9311", 16);
      if (i)
        assert.deepEqual(s.points[0], drawing.strokes.at(-1).points.at(-1));
      assert.deepEqual(s.points.at(-1), [x, y, 10]);
      drawing.strokes.push(s);
    });
    assert.equal(isDrawing(drawing), false);
    delete drawing.trail;
    assert.ok(isDrawing(drawing));
  });
});

test("拒绝损坏的草稿及超过绘画上限的存档", () => {
  const art = welcome(),
    stroke = art.strokes[0];
  assert.ok(isDrawing(JSON.parse(JSON.stringify(art))));
  for (const change of [
    { mode: "unknown" },
    { count: 1 },
    { count: 2.5 },
    { count: 13 },
    { trail: -1 },
    { strokes: Array(maxStrokes + 1).fill(stroke) },
    ...[
      { ink: "invalid" },
      { width: 0 },
      { points: [[0, 0, 0]] },
      { points: [[1025, 0, 11]] },
      { points: Array(maxPoints + 1).fill([0, 0, 10]) },
    ].map((p) => ({ strokes: [{ ...stroke, ...p }] })),
  ])
    assert.equal(isDrawing({ ...art, ...change }), false);
});
