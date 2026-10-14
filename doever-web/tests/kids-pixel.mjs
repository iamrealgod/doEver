import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  paint,
  patterns,
  progress,
  diagram,
  beadList,
  readDraft,
} from "../src/utils/pixel.ts";
test("旧稿、临摹稿兼容，未知底稿不影响作品", () => {
  const art = blank(8);
  art.cells[2] = "#abcd12";
  assert.deepEqual(readDraft(JSON.stringify({ ...art, guide: "小青蛙" })), art);
  art.guide = "爱心";
  assert.deepEqual(readDraft(JSON.stringify(art)), art);
});
test("快速划线自动选色，空白格不着色，多画的格子需擦除", () => {
  for (const { art } of patterns) {
    const draft = blank(art.size);
    for (let y = 0; y < art.size; y++)
      paint(draft, { x: 0, y }, { x: art.size - 1, y }, "#246724", false, art);
    assert.deepEqual(draft, art);
    assert.ok(progress(draft, art).complete);
    draft.cells[0] = "#abcabc";
    assert.equal(progress(draft, art).extras, 1);
    assert.equal(progress(draft, art).complete, false);
  }
});
test("图纸合并同色大小写、色号和用量与格子匹配", () => {
  const a = blank(8);
  a.cells[0] = "#ffffff";
  a.cells[1] = "#FFFFFF";
  a.cells[2] = "#abcdef";
  assert.deepEqual(beadList(a), [
    { color: "#FFFFFF", count: 2, id: 1 },
    { color: "#ABCDEF", count: 1, id: 2 },
  ]);
  assert.match(diagram(a), /共 3 颗/);
  assert.match(diagram(a), /#ABCDEF/);
  assert.match(diagram(a), /x="120" y="0"/);
});
