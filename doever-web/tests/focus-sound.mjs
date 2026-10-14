import test from "node:test";
import assert from "node:assert/strict";
import {
  initialClock,
  readClock,
  toggle,
  finish,
  dialMinutes,
  durationLabel,
  remaining,
} from "../src/utils/focus.ts";
import { fillNoise, validMix } from "../src/utils/sound.ts";

test("表盘顺时针读数、秒数向上取整和损坏缓存", () => {
  assert.deepEqual(
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].map(([x, y]) => dialMinutes(x, y)),
    [60, 15, 30, 45],
  );
  assert.equal(durationLabel(1), "00:01");
  assert.equal(durationLabel(3600000), "60:00");
  for (const invalid of [
    { focus: 61 },
    { rest: 0 },
    { mode: "test" },
    { paused: 3600000 },
    { task: 23 },
    { rounds: -7 },
  ]) {
    assert.equal(
      readClock(JSON.stringify({ ...initialClock, ...invalid })),
      initialClock,
    );
  }
});
test("保存暂停状态和跨日补记，不重复统计或计入休息", () => {
  const now = new Date(2026, 1, 10, 23, 50).getTime();
  const start = toggle(
    {
      ...initialClock,
      day: new Date(now).toDateString(),
      rounds: 2,
      minutes: 50,
    },
    now,
  );
  const paused = readClock(JSON.stringify(toggle(start, now + 1250)));
  assert.equal(remaining(paused, now + 300000), 25 * 60000 - 1250);
  const resumed = toggle(paused, now + 70000);
  const done = finish(resumed, now + 86400000 * 2);
  assert.equal(done.rounds, 1);
  assert.equal(done.minutes, 25);
  assert.equal(done.day, new Date(2026, 1, 11).toDateString());
  assert.equal(finish(done, now + 86400000 * 3), done);
  const rest = toggle({ ...done, mode: "rest" }, resumed.deadline);
  assert.deepEqual(finish(rest, rest.deadline), { ...done, mode: "rest" });
});
test("混音音量必须为四个 0 到 100 的整数，雨声、白噪声采样可用", () => {
  assert.equal(validMix([0, 25, 50, 100]), true);
  for (const mix of [
    null,
    [5],
    [1, 2, -1, 4],
    [1, 2, 3, "4"],
    [50, 99, 0, 101],
    [1, 2, 3.5, 4],
  ])
    assert.equal(validMix(mix), false);
  for (const rain of [true, false]) {
    const samples = new Float32Array(44100);
    fillNoise(samples, 44100, rain);
    assert.ok(samples.every(Number.isFinite));
    assert.ok(samples.some((n) => n < 0) && samples.some((n) => n > 0));
  }
});
