import test from "node:test";
import assert from "node:assert/strict";
import {
  erase,
  extend,
  flow,
  flower,
  fresh,
  isProgress,
  levels,
  mix,
  movable,
  rotate,
} from "../src/pages/kids/pipes/engine.ts";
test("每座花园都能只靠旋转通关，环路不会重复浇水", () => {
  for (const { start, solution } of levels) {
    assert.equal(flow(start).complete, false);
    const board = start.slice();
    for (let i = 0; i < board.length; i++) {
      for (
        let n = 0;
        n < 3 && movable(board[i]) && board[i] !== solution[i];
        n++
      )
        board[i] = rotate(board[i]);
    }
    assert.deepEqual(board, solution);
    const network = flow(board);
    assert.ok(network.complete);
    assert.equal(network.count, board.filter(flower).length - 1);
    assert.equal(network.watered, network.count);
    assert.equal(new Set(network.connected).size, network.connected.length);
  }
});
test("管口不对接就停止，跨行相邻的下标不能通水，空转支路也要排查", () => {
  const { start, solution } = levels[0];
  const net = flow(start);
  assert.equal(net.leaks[7], 2);
  assert.equal(net.depth[8], -1);
  const edge = solution.slice();
  edge[11] = 10;
  edge[12] = 8;
  assert.equal(flow(edge).leaks[11], 2);
  assert.equal(flow(edge).watered, 0);
  const dry = solution.slice();
  dry[0] = 10;
  assert.equal(flow(dry).watered, 1);
  assert.equal(flow(dry).complete, false);
});
test("快速连线自动生成转角与分叉，擦除同步剪掉断开的管道", () => {
  const branch = extend(extend(fresh().design, 7, 11), 9, 21);
  assert.equal(branch[9], 14);
  assert.equal(flow(branch).watered, 2);
  const trimmed = erase(branch, 10);
  assert.equal(flow(trimmed).watered, 1);
  assert.equal(trimmed[11], 0);
  assert.equal(trimmed[9], 12);
  assert.ok(flow(trimmed).complete);
  assert.ok(!flow(mix(trimmed, () => 0.51)).complete);
  assert.deepEqual(erase(trimmed, 6), trimmed);
});
test("拒绝损坏的水管存档和被替换的固定管件", () => {
  const p = fresh();
  assert.ok(isProgress(p));
  assert.equal(isProgress(null), false);
  assert.equal(isProgress({ ...p, stage: 100 }), false);
  assert.equal(isProgress({ ...p, design: [] }), false);
  const tampered = structuredClone(p);
  tampered.boards[0][6] = 4;
  assert.equal(isProgress(tampered), false);
  const leak = structuredClone(p);
  leak.design[7] = 10;
  assert.equal(isProgress(leak), false);
});
