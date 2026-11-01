import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  advance,
  total,
  budgetFits,
  suggest,
  remaining,
  jobs,
  sum,
  restore,
  ready,
  money,
} from "../src/pages/kids/market/game.ts";

test("森林超市 · 重复商品逐件计价和扫码，清单不可串货", () => {
  const p = { ...fresh(1), basket: [3, 3, 3, 4] };
  assert.equal(advance(p), p);
  assert.deepEqual(remaining(p.basket, jobs[1].list), [3]);
  assert.equal(total(jobs[1].list), 140);
  const scan = advance({ ...p, basket: jobs[1].list });
  assert.equal(scan.stage, "scan");
  assert.equal(advance({ ...scan, scanned: [4, 3] }).stage, "scan");
  const pay = advance({ ...scan, scanned: [4, 3, 4, 3] });
  assert.equal(pay.stage, "pay");
  assert.equal(advance({ ...pay, paid: [100] }).stage, "pay");
  assert.equal(advance({ ...pay, paid: [100, 50] }).stage, "change");
});

test("森林超市 · 十元三件有多解，提示只推荐能完成的组合", () => {
  const p = fresh(3);
  assert.ok(ready({ ...p, basket: [0, 4, 4] }));
  assert.ok(ready({ ...p, basket: [5, 3, 5] }));
  assert.equal(budgetFits(72, 2), false);
  for (let i = 0; i < 3; i++) p.basket.push(suggest(p));
  assert.ok(ready(p));
});

test("森林超市 · 元角换算、付款及所有任务的找零均有解", () => {
  assert.equal(money(0), "0元");
  assert.equal(money(7), "7角");
  assert.equal(money(123), "12元3角");
  for (const [task, job] of jobs.entries()) {
    const basket =
      task === 4 ? [7, 7, 7, 7, 7, 7] : task === 3 ? [0, 4, 4] : job.list;
    let p = {
      ...fresh(task),
      basket,
      stage: "pay",
      scanned: basket,
      paid: job.wallet,
    };
    p = advance(p);
    while (p.stage === "change") {
      assert.ok(p.returned.length < 16);
      const coin = suggest(p);
      assert.ok(coin > 0);
      p = advance({ ...p, returned: [...p.returned, coin] });
    }
    assert.equal(p.stage, "done");
    assert.equal(sum(p.returned), sum(job.wallet) - total(basket));
    assert.deepEqual(restore(JSON.stringify(p)), p);
  }
});

test("森林超市 · 付款正好跳过找零，错误的存档不进入结账", () => {
  const basket = [0, 3, 5, 1];
  const p = { ...fresh(4), basket, stage: "pay", scanned: basket, paid: [100] };
  assert.equal(advance(p).stage, "done");
  for (const broken of [
    { paid: [100, 100] },
    { scanned: [0, 0, 0, 0] },
    { task: 5 },
    { stage: "done", returned: [5] },
  ]) {
    assert.deepEqual(restore(JSON.stringify({ ...p, ...broken })), fresh());
  }
  assert.deepEqual(restore("{"), fresh());
});
