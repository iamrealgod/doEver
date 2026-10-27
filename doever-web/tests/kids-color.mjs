import test from "node:test";
import assert from "node:assert/strict";
import {
  goals,
  paints,
  limit,
  mix,
  matched,
  hint,
  isRecipe,
  sameMix,
  isExperiment,
} from "../src/pages/kids/color/mix.ts";
test("颜色来自颜料比例，顺序和等比例增减不改变结果", () => {
  assert.equal(mix([]), null);
  for (const [i, [, hex]] of paints.entries())
    assert.equal(mix([i]).toString().toLowerCase(), hex);
  for (const { drops } of goals) {
    const more = drops.concat(drops).reverse();
    assert(sameMix(more, drops));
    assert(matched(more, drops));
    assert.equal(mix(more).toString(), mix(drops).toString());
    assert(!matched([], drops));
  }
  assert(!matched([4], [1, 2]));
  assert(!sameMix([1, 2, 2], [1, 2]));
});
test("从满瓶、空瓶和杂色出发，逐步提示都可达到九种目标色", () => {
  for (const { drops } of goals) {
    for (const initial of [Array(limit).fill(6), [], [0, 0, 1, 4, 6, 6]]) {
      const a = initial.slice();
      for (let j = 0; j < limit * 2 && !matched(a, drops); j++) {
        const { id, remove } = hint(a, drops);
        if (remove) {
          assert(a.includes(id));
          a.splice(a.lastIndexOf(id), 1);
        } else a.push(id);
        assert(a.length <= limit);
      }
      assert(matched(a, drops));
    }
  }
});
test("忽略异常颜色和进度记录", () => {
  assert(!isRecipe([7]));
  assert(!isRecipe([-1]));
  assert(!isRecipe([]));
  assert(!isRecipe(Array(17).fill(2)));
  assert(!isExperiment(null));
  assert(isExperiment({ level: -1, drops: [] }));
  assert(!isExperiment({ level: goals.length, drops: [1, 2] }));
});
