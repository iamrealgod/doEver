import test from "node:test";
import assert from "node:assert/strict";
import { moveProject, resolveProjectOrder } from "../src/utils/projectOrder.ts";

const agent = { slug: "agent", id: "001" };
const voice = { slug: "voice", id: "002" };
const focus = { slug: "focus", id: "003" };
const palette = { slug: "palette", id: "004" };
const projects = Object.freeze([agent, voice, focus, palette]);

test("按标识恢复顺序，忽略重复和下架项，遗漏及新增作品按默认顺序追加", () => {
  const stored = ["focus", null, "removed", "agent", "focus", 1];
  assert.deepEqual(resolveProjectOrder(projects, stored), [
    focus,
    agent,
    voice,
    palette,
  ]);
});

test("未保存或记录损坏时沿用默认顺序", () => {
  for (const stored of [null, undefined, "focus", {}, [], ["removed"]]) {
    assert.deepEqual(resolveProjectOrder(projects, stored), projects);
  }
});

test("移动到指定位置时保留作品编号和其余作品的相对顺序", () => {
  const next = moveProject(projects, 1, 3);
  assert.deepEqual(next, [agent, focus, palette, voice]);
  assert.deepEqual(moveProject(next, 3, 0), [voice, agent, focus, palette]);
  assert.deepEqual(next, [agent, focus, palette, voice]);
});

test("空列表、同位置及非法索引不改变顺序", () => {
  assert.deepEqual(moveProject([], 0, 0), []);
  for (const i of [-1, 1, 1.5, 4, NaN]) {
    assert.deepEqual(moveProject(projects, i, 1), projects);
    assert.deepEqual(moveProject(projects, 1, i), projects);
  }
});
