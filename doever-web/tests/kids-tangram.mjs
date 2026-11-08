import test from "node:test";
import assert from "node:assert/strict";
import {
  levels,
  free,
  valid,
  points,
  correct,
  aligned,
  snap,
  match,
  clamp,
  empty,
} from "../src/pages/kids/tangram/puzzle.ts";
function pairs(ps) {
  return ps.map((a, i) => [a, ps[(i + 1) % ps.length]]);
}
function disjoint(a, b) {
  return [...pairs(a), ...pairs(b)].some(([p, q]) => {
    const project = (r) => (q.y - p.y) * r.x - (q.x - p.x) * r.y;
    return (
      Math.min(...a.map(project)) >= Math.max(...b.map(project)) - 1e-6 ||
      Math.min(...b.map(project)) >= Math.max(...a.map(project)) - 1e-6
    );
  });
}
for (const l of levels.slice(0, free))
  test("七巧板可解 · " + l.name, () => {
    const board = l.targets;
    assert(valid(board, l.unit));
    const ps = board.map((p) => points(p, 1));
    assert.deepEqual(
      ps.map((v) =>
        Math.round(
          Math.abs(
            pairs(v).reduce((s, [a, b]) => s + a.x * b.y - a.y * b.x, 0) / 2,
          ),
        ),
      ),
      [4, 4, 2, 1, 1, 2, 2],
    );
    const placed = [];
    for (const p of board) {
      for (const other of placed)
        assert(
          disjoint(ps[p.id], ps[other.id]),
          "重叠 " + p.id + " 与 " + other.id,
        );
      placed.push(snap({ ...p, x: p.x + 11, y: p.y - 8 }, placed, l));
    }
    assert.equal(correct(placed, l), 7);
    assert(match({ ...board[0], id: 1 }, board[0]));
    assert(!aligned({ ...board[6], flip: !board[6].flip }, board[6]));
  });
test("七巧板边界和受损存档", () => {
  const unit = 66;
  for (const id of [0, 1, 2, 3, 4, 5, 6])
    for (let turn = 0; turn < 8; turn++) {
      const p = clamp({ ...empty(id), x: 5000, y: -5000, turn }, unit);
      assert(valid([p], unit));
      assert(!valid([p, p], unit));
      assert(!valid([{ ...p, x: NaN }], unit));
    }
  assert(!valid([null], unit));
  assert(!valid([{ ...empty(0), id: 7 }], unit));
});
