import test from "node:test";
import assert from "node:assert/strict";
import {
  applyActions,
  editEntry,
  monthEntries,
  readBook,
  shiftMonth,
  today,
  totals,
} from "../src/utils/ledger.ts";

const add = (title, amount, category = "餐饮", date = "2024-02-29") => ({
  op: "add",
  title,
  amount,
  category,
  date,
  kind: "expense",
});
const change = { op: "updateLast", amount: "20" };
const four = [
  add("早餐", "10"),
  add("牙膏", "6", "日用"),
  add("咖啡", "9.9"),
  add("香烟", "16", "购物"),
];

test("口述多笔后改价，顺序与金额一致，存储只保留结构化字段", () => {
  const entries = applyActions([], four);
  assert.equal(totals(entries).expense, "41.90");
  const updated = applyActions(entries, [change]);
  assert.equal(entries[0].amount, "16.00");
  assert.equal(updated[0].amount, "20.00");
  assert.deepEqual(
    updated.map((x) => x.title),
    ["香烟", "咖啡", "牙膏", "早餐"],
  );
  assert.equal(updated[0].id, entries[0].id);
  assert.deepEqual(totals(updated), {
    expense: "45.90",
    income: "0.00",
    balance: "-45.90",
  });
  assert.deepEqual(
    totals(applyActions([], [...four, change])),
    totals(updated),
  );
  assert.deepEqual(readBook(JSON.stringify(updated)), updated);
  assert.deepEqual(Object.keys(updated[0]).sort(), [
    "amount",
    "category",
    "date",
    "id",
    "kind",
    "title",
  ]);
});

test("跨月补录时只修改最后录入项，展示仍按日期排序", () => {
  const book = applyActions(
    [],
    [
      { ...add("工资", "9900.30", "工资"), kind: "income" },
      add("牛奶", "0.10", "餐饮", "2024-02-27"),
      add("车票", "0.20", "交通", "2023-12-31"),
    ],
  );
  assert.equal(totals(book).balance, "9900.00");
  assert.equal(monthEntries(book, "2024-02")[0].title, "工资");
  const edited = editEntry(book, book[2].id, { ...book[2], title: "绩效" });
  const updated = applyActions(edited, [change]);
  assert.equal(monthEntries(updated, "2024-02", "收入")[0].title, "绩效");
  assert.equal(monthEntries(updated, "2024-02", "餐饮")[0].title, "牛奶");
  assert.equal(monthEntries(updated, "2023-12", "车票")[0].amount, "20.00");
  assert.equal(shiftMonth("2024-01", -1), "2023-12");
  assert.equal(shiftMonth("2023-12", 1), "2024-01");
  assert.match(today(), /^\d{4}-\d\d-\d\d$/);
});

test("金额与日期校验，任一项不完整时整批不入账", () => {
  const entries = applyActions([], four);
  for (const amount of [
    "0",
    "00.00",
    "1e3",
    "-2",
    "1.234",
    "100000000",
    "NaN",
    0.12,
    "",
    "元",
  ]) {
    assert.throws(() => applyActions(entries, [change, add("咖啡", amount)]));
    assert.equal(entries[0].amount, "16.00");
  }
  for (const invalid of [
    { kind: "loan" },
    { date: "2025-02-29" },
    { date: "2999-12-31" },
    { category: "未知" },
    { title: " " },
    { title: "甲".repeat(17) },
    { op: "clear" },
  ]) {
    assert.throws(() => applyActions(entries, [{ ...four[0], ...invalid }]));
  }
  assert.throws(() => applyActions([], [change]));
  assert.throws(() => applyActions(entries, []));
  assert.throws(() => applyActions(entries, Array(21).fill(four[1])));
  assert.equal(
    totals(applyActions([], Array(20).fill(add("大额", "99999999.99"))))
      .expense,
    "1999999999.80",
  );
});

test("损坏账本或记录冲突不允许覆盖", () => {
  const entries = applyActions([], four);
  assert.deepEqual(readBook(null), []);
  for (const raw of [
    "null",
    "{",
    "{}",
    JSON.stringify([entries[0], entries[0]]),
  ]) {
    assert.throws(() => readBook(raw));
  }
  assert.throws(() => editEntry(entries, "missing", four[0]));
});
