import test from "node:test";
import assert from "node:assert/strict";
import {
  blankDraft,
  saveItems,
  readInventory,
  findItems,
  locationText,
} from "../src/utils/inventory.ts";

const spot = { room: "书房", spot: "左柜 · 上层" };
const draft = {
  ...blankDraft(spot),
  name: "护照、户口本， 票据\nU盘",
  quantity: "2",
  note: "证件 袋子",
};
const items = saveItems([], draft);

test("同柜批量录入，数量汇总，别名和地址组合搜索", () => {
  const restored = readInventory(JSON.stringify(items));
  assert.deepEqual(restored, items);
  assert.equal(findItems(restored).count, 8);
  assert.equal(findItems(restored).rooms[0].count, 8);
  assert.equal(findItems(restored, "左柜  证件 u盘").count, 2);
  assert.equal(findItems(restored, "", "客厅").count, 0);
  assert.equal(locationText(items[0]), "护照 × 2　书房 → 左柜 · 上层");
});

test("整处移动和单件编辑不修改旧清单，重名冲突时整批拒绝", () => {
  const move = findItems(items).shelves[0];
  const next = { ...blankDraft({ room: "卧室", spot: "床头柜" }), move };
  const moved = saveItems(items, next);
  assert.equal(findItems(moved, "卧室").count, 8);
  assert.equal(findItems(items, "卧室").count, 0);
  const edited = saveItems(moved, {
    ...draft,
    name: "重命名",
    edit: moved[0],
    quantity: "1",
  });
  assert.equal(findItems(edited, "书房").count, 1);
  assert.equal(findItems(edited, "卧室").count, 6);
  assert.equal(findItems(edited, "护照").count, 0);
  const two = saveItems(items, { ...blankDraft(next), name: "u盘" });
  assert.throws(() => saveItems(two, next), /重复/);
  assert.equal(findItems(two).count, 9);
  assert.throws(() => saveItems(items, { ...draft, move }), /换一个/);
});

test("损坏数据、重复名称、数量或位置无效时不能静默写入", () => {
  for (const bad of [
    "{",
    "{}",
    '["test"]',
    "null",
    JSON.stringify([...items, ...items]),
  ])
    assert.throws(() => readInventory(bad));
  for (const patch of [
    { name: " 、；" },
    { name: "123，123" },
    { name: "a".repeat(41) },
    { photo: 3 },
    { spot: " " },
    { quantity: "0" },
    { quantity: "0.5" },
    { quantity: "10000" },
    { quantity: "1e2" },
  ])
    assert.throws(() => saveItems([], { ...draft, ...patch }));
  assert.throws(() => saveItems(items, { ...draft, name: "u盘" }), /重复/);
  assert.throws(() => saveItems(items, { ...draft, edit: items[0] }), /一个/);
  assert.throws(
    () => readInventory(JSON.stringify(Array(1001).fill(items[0]))),
    /1000/,
  );
});

test("批量存放共用照片，未指明房间也能查找，移动、单项换图不影响其他记录", () => {
  const rows = saveItems([], {
    ...draft,
    room: "",
    spot: "梳妆台抽屉",
    name: "身份证、护照",
    photo: "picture",
  });
  const restored = readInventory(JSON.stringify(rows));
  assert.equal(findItems(restored, "护照 梳妆台").count, 2);
  assert.equal(restored[0].room, "未分房间");
  const move = findItems(restored).shelves[0];
  const moved = saveItems(restored, { ...blankDraft(spot), move });
  assert.deepEqual(
    moved.map((x) => x.photo),
    ["picture", "picture"],
  );
  const next = saveItems(moved, {
    ...moved[0],
    quantity: "1",
    edit: moved[0],
    photo: "new",
  });
  assert.deepEqual(
    next.map((x) => x.photo),
    ["new", "picture"],
  );
  const clear = saveItems(next, {
    ...next[0],
    quantity: "1",
    edit: next[0],
    photo: undefined,
  });
  assert.deepEqual(
    clear.map((x) => x.photo),
    [undefined, "picture"],
  );
});
