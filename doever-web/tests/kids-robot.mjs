import test from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  isProgress,
  levels,
  limit,
  newProgress,
  placeTile,
  solve,
  start,
  trace,
} from "../src/pages/kids/robot/engine.ts";

test("九座岛都可达，指令格足够，解法必须收齐星星", () => {
  for (const { map, name } of levels) {
    assert.ok(isProgress({ ...newProgress(), island: map }), name);
    const moves = solve(map);
    assert.ok(moves && moves.length <= limit, name);
    const result = trace(map, { moves, loops: 1 }).at(-1);
    assert.equal(result.done, true);
    assert.equal(map[result.at], "F");
    for (const [i, tile] of [...map].entries()) {
      if (tile === "*") assert.ok(result.stars & (1 << i));
    }
  }
});

test("完整循环、提前抵达、弹簧跨海、越界停留和未收齐星星", () => {
  const staircase = trace(levels[3].map, { moves: ["up", "right"], loops: 4 });
  assert.equal(staircase.length, 9);
  assert.equal(staircase.at(-1).done, true);
  const jump = trace(levels[8].map, { moves: ["up", "right", "up"], loops: 3 });
  assert.equal(jump.length, 7);
  assert.equal(jump[2].at - jump[1].at, 2);
  assert.equal(jump.at(-1).done, true);
  const { map } = levels[0];
  const off = trace(map, { moves: ["left", "right"], loops: 2 });
  assert.equal(off.length, 2);
  assert.equal(off[1].blocked, true);
  assert.equal(off[1].at, start(map).at);
  assert.equal(advance(map, { at: 13, stars: 0 }, "right").done, false);
});

test("造岛保护起点和终点，断路和存档异常可识别", () => {
  const p = newProgress();
  assert.ok(isProgress(p));
  const island = placeTile(p.island, 2, "F");
  assert.equal(island[0], ".");
  assert.equal(placeTile(island, 2, "#"), island);
  assert.equal(
    solve(placeTile(placeTile(island, 23, "#"), 19, "#")),
    undefined,
  );
  assert.ok(!isProgress({ ...p, island: ".".repeat(25) }));
  p.plans[0] = { moves: ["bad"], loops: 1 };
  assert.ok(!isProgress(p));
});
