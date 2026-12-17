import Decimal from "decimal.js";

export const ledgerKey = "doever:ledger:v1";
export const categories = [
  "餐饮",
  "交通",
  "购物",
  "日用",
  "住房",
  "娱乐",
  "医疗",
  "学习",
  "工资",
  "其他",
] as const;
export type Category = (typeof categories)[number];
export type Draft = {
  title: string;
  amount: string;
  kind: "expense" | "income";
  category: Category;
  date: string;
};
export type Entry = Draft & { id: string };
export type Action =
  ({ op: "add" } & Draft) | { op: "updateLast"; amount: string };
export type LedgerReply = { actions: Action[] };

const pad = (n: number) => String(n).padStart(2, "0");

export function today() {
  const now = new Date();
  return [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join(
    "-",
  );
}

export function shiftMonth(month: string, delta: number) {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(year, m - 1 + delta, 1);
  return date.getFullYear() + "-" + pad(date.getMonth() + 1);
}

function formatAmount(value: string) {
  if (
    typeof value !== "string" ||
    !/^\d{1,8}(\.\d{1,2})?$/.test(value.trim()) ||
    !/[1-9]/.test(value)
  )
    throw Error("请输入 0.01 到 99999999.99 元，最多两位小数");
  return new Decimal(value.trim()).toFixed(2);
}

function validate({ title, amount, category, kind, date }: Draft): Draft {
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 16 ||
    /[\r\n]/.test(title)
  )
    throw Error("请输入 1 至 16 个字的名称");
  if (
    !categories.includes(category) ||
    (kind !== "expense" && kind !== "income")
  )
    throw Error("请选择收支和分类");
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    date < "1900-01-01" ||
    date > today() ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("请选择 1900 年至今天的有效日期");
  return {
    title: title.trim(),
    amount: formatAmount(amount),
    category,
    kind,
    date,
  };
}

export function readBook(raw: string | null | undefined): Entry[] {
  if (raw == null) return [];
  try {
    const rows: Entry[] = JSON.parse(raw);
    const ids = new Set<string>();
    return rows.map((row) => {
      if (typeof row.id !== "string" || !row.id || ids.has(row.id))
        throw Error();
      ids.add(row.id);
      return { ...validate(row), id: row.id };
    });
  } catch {
    throw Error("无法读取本机账本，请检查设备日期和存储。原数据已保留");
  }
}

// 始终按录入顺序定位上一笔，日期排序只影响展示。
export function applyActions(entries: Entry[], actions: Action[]): Entry[] {
  if (!Array.isArray(actions) || actions.length === 0 || actions.length > 20)
    throw Error("一次请说清 1 至 20 笔收支");
  const result = [...entries];
  for (const action of actions) {
    if (action?.op === "add") {
      result.unshift({
        ...validate(action),
        id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2),
      });
    } else if (action?.op === "updateLast") {
      if (!result.length) throw Error("还没有可修改的上一笔");
      result[0] = { ...result[0], amount: formatAmount(action.amount) };
    } else throw Error("未能确认记账操作，请换个说法");
  }
  return result;
}

export function editEntry(entries: Entry[], id: string, draft: Draft) {
  const index = entries.findIndex((row) => row.id === id);
  if (index < 0) throw Error("记录已不存在，请重新选择");
  const result = [...entries];
  result[index] = { ...validate(draft), id };
  return result;
}

export function monthEntries(entries: Entry[], month: string, query = "") {
  const q = query.trim().toLowerCase();
  return entries
    .filter(
      (row) =>
        row.date.startsWith(month + "-") &&
        (!q ||
          [
            row.title,
            row.category,
            row.amount,
            row.kind === "income" ? "收入" : "支出",
          ].some((s) => s.toLowerCase().includes(q))),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function totals(entries: Entry[]) {
  let expense = new Decimal(0),
    income = new Decimal(0);
  for (const entry of entries) {
    if (entry.kind === "expense") expense = expense.plus(entry.amount);
    else income = income.plus(entry.amount);
  }
  return {
    expense: expense.toFixed(2),
    income: income.toFixed(2),
    balance: income.minus(expense).toFixed(2),
  };
}
