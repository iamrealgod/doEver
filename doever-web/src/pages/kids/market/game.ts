import type { Progress } from "./types";

// 金额统一用整数角，包括钱包中的每张玩具钞票和每枚硬币。
export const goods = [
  { name: "苹果", price: 20 },
  { name: "橙子", price: 15 },
  { name: "葡萄", price: 45 },
  { name: "牛奶", price: 30 },
  { name: "吐司", price: 40 },
  { name: "果汁", price: 35 },
  { name: "胡萝卜", price: 28 },
  { name: "西瓜", price: 62 },
  { name: "西兰花", price: 25 },
];
export const cash = [500, 200, 100, 50, 10, 5, 1];
export const jobs = [
  { name: "爱心早餐", goal: "照着清单买两件", list: [0, 3], wallet: [100] },
  {
    name: "双人野餐",
    goal: "每样各买两份",
    list: [3, 3, 4, 4],
    wallet: [100, 50, 50],
  },
  {
    name: "缤纷果蔬",
    goal: "算一算元和角",
    list: [6, 1, 2, 5],
    wallet: [200, 100, 50, 10, 5],
  },
  {
    name: "刚好十元",
    goal: "任意三件，正好 10 元",
    list: [],
    wallet: [200, 50, 10, 10, 10],
  },
  {
    name: "自由选购",
    goal: "挑喜欢的，最多六件",
    list: [],
    wallet: [500, 200, 100, 50, 10, 10, 10, 10, 5, 1, 1, 1, 1],
  },
];
export const budgetJob = 3;
export const freeJob = jobs.length - 1;
export function money(v: number) {
  const yuan = Math.floor(v / 10),
    jiao = v % 10;
  return (yuan || !jiao ? yuan + "元" : "") + (jiao ? jiao + "角" : "");
}
export function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}
export function total(items: number[]) {
  return sum(items.map((i) => goods[i].price));
}

// 逐个匹配，重复商品或同面额纸币不可只比对种类。
export function remaining(source: number[], used: number[]) {
  const rest = source.slice();
  for (const id of used) {
    const i = rest.indexOf(id);
    if (i >= 0) rest.splice(i, 1);
  }
  return rest;
}
export function fresh(task = 0, completed: number[] = []): Progress {
  return {
    stage: "shop",
    task,
    basket: [],
    paid: [],
    scanned: [],
    returned: [],
    completed,
  };
}
export function limit(task: number) {
  return task === freeJob ? 6 : task === budgetJob ? 3 : jobs[task].list.length;
}
export function ready({ task, basket }: Progress) {
  if (task === freeJob) return !!basket.length;
  if (basket.length !== limit(task)) return false;
  return task === budgetJob
    ? total(basket) === 100
    : !remaining(basket, jobs[task].list).length;
}
export function budgetFits(left: number, count: number): boolean {
  if (!count) return left === 0;
  return goods.some(
    (item) => item.price <= left && budgetFits(left - item.price, count - 1),
  );
}

export function tip(p: Progress) {
  const { task, stage, basket, scanned, paid, returned } = p;
  if (stage === "shop") {
    if (task === budgetJob) {
      const cost = total(basket);
      const fits = budgetFits(100 - cost, 3 - basket.length);
      if (!fits) return "换一件试试，这样凑不成 10 元";
      if (basket.length < 3)
        return "还差 " + (3 - basket.length) + " 件，共 " + money(100 - cost);
    } else if (task === freeJob)
      return basket.length ? "挑好了，去扫码吧" : "今天想买点什么？";
    else {
      const extras = remaining(basket, jobs[task].list);
      if (extras.length)
        return "把多拿的" + goods[extras[0]].name + "送回货架吧";
      if (!ready(p)) return "把清单里的商品放进篮子吧";
    }
    return "买齐啦，去扫码吧！";
  }
  if (stage === "scan")
    return basket.length === scanned.length
      ? "扫完了，轮到顾客付款啦"
      : "点商品，或拖到扫码台";
  if (stage === "done")
    return paid.length && sum(paid) === total(basket)
      ? "刚好付清，不用找零！"
      : "金额对上啦，收好小票！";
  const paying = stage === "pay";
  const left = paying
    ? total(basket) - sum(paid)
    : sum(paid) - total(basket) - sum(returned);
  if (!left) return paying ? "正好付清！" : "找齐啦，交给顾客吧";
  if (left < 0)
    return paying
      ? "够啦，付钱后试试找零"
      : "多了 " + money(-left) + "，拿回一些吧";
  if (!paying && !returned.length) return "换你当收银员，试着找零吧";
  return paying ? "还要付 " + money(left) : "还要找 " + money(left);
}
export function suggest(p: Progress) {
  const { stage, task, basket, paid, returned } = p;
  if (stage === "shop") {
    if (ready(p)) return;
    if (task === budgetJob) {
      if (basket.length === 3) return;
      const i = goods.findIndex((item) =>
        budgetFits(100 - total(basket) - item.price, 2 - basket.length),
      );
      return i < 0 ? undefined : i;
    }
    if (!remaining(basket, jobs[task].list).length)
      return remaining(jobs[task].list, basket)[0];
  }
  if (stage === "pay") {
    const left = total(basket) - sum(paid);
    const available = remaining(jobs[task].wallet, paid);
    if (left > 0) return available.find((v) => v <= left) ?? available.at(-1);
  }
  if (stage === "change")
    return cash.find((v) => v <= sum(paid) - total(basket) - sum(returned));
}

export function advance(p: Progress): Progress {
  const { stage, task, basket, scanned, paid, returned, completed } = p;
  if (stage === "shop" && ready(p)) return { ...p, stage: "scan" };
  if (stage === "scan" && scanned.length === basket.length)
    return { ...p, stage: "pay" };
  const change = sum(paid) - total(basket);
  if (stage === "pay" && change > 0) return { ...p, stage: "change" };
  if ((stage === "pay" || stage === "change") && change === sum(returned))
    return {
      ...p,
      stage: "done",
      completed: completed.includes(task) ? completed : [...completed, task],
    };
  return p;
}

export function restore(raw: string | null): Progress {
  try {
    const p: Progress = JSON.parse(raw ?? "null");
    const { stage, task, basket, scanned, paid, returned, completed } = p;
    const index = ["shop", "scan", "pay", "change", "done"].indexOf(stage);
    if (
      index < 0 ||
      !Number.isInteger(task) ||
      !jobs[task] ||
      ![basket, scanned, paid, returned, completed].every(
        (a) => Array.isArray(a) && a.every(Number.isInteger),
      ) ||
      completed.length > jobs.length ||
      !completed.every((i) => jobs[i]) ||
      basket.length > limit(task) ||
      !basket.every((i) => goods[i]) ||
      remaining(scanned, basket).length ||
      remaining(paid, jobs[task].wallet).length ||
      !returned.every((n) => cash.includes(n)) ||
      returned.length > 16 ||
      (!index && scanned.length) ||
      (index > 0 && !ready(p)) ||
      (index < 2 && paid.length) ||
      (index >= 2 && scanned.length !== basket.length) ||
      (index < 3 && returned.length) ||
      (index === 3 && sum(paid) <= total(basket)) ||
      (index === 4 && sum(paid) !== total(basket) + sum(returned))
    )
      return fresh();
    return p;
  } catch {
    return fresh();
  }
}
