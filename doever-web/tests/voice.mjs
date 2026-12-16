import assert from "node:assert/strict";
import test from "node:test";
import {
  chineseVoices,
  speechBalance,
  speechLines,
  speechTerms,
} from "../src/utils/voice.ts";

test("仅保留中文语音，并优先使用本机音色", () => {
  const voices = [
    "en",
    "zh-Hant-TW",
    "ja-JP",
    "cmn_CN",
    "zheng",
    "YUE-HK",
    "zh",
  ].map((lang, i) => ({
    lang,
    default: i === 3,
    localService: i > 1,
  }));
  assert.deepEqual(
    chineseVoices(voices).map((v) => v.lang),
    ["cmn_CN", "YUE-HK", "zh", "zh-Hant-TW"],
  );
  assert.deepEqual(chineseVoices(voices.slice(0, 1)), []);
});

test("术语按行校验空值、重复项、长度和条数", () => {
  assert.deepEqual(
    { ...speechTerms(" 行长＝航掌 \n\n角色=觉色").terms },
    { 行长: "航掌", 角色: "觉色" },
  );
  for (const value of [
    "行长=",
    "行长",
    "行长=航掌\n行长=航涨",
    "长".repeat(61) + "=长",
    "语=" + "长".repeat(81),
    Array.from({ length: 41 }, (_, i) => i + "=词").join("\n"),
  ]) {
    assert.ok(speechTerms(value).termsError);
  }
});

test("逐句起播保留标点与引号，长段拆分不打断代理对", () => {
  assert.deepEqual(speechLines("  \n"), []);
  assert.deepEqual(speechLines("他说：“到了吗？”\r\n到了！"), [
    "他说：“到了吗？”",
    "到了！",
  ]);
  const long = "甲".repeat(119) + "🌊海";
  assert.deepEqual(speechLines(long), [long.slice(0, -1), "海"]);
});

test("任一总额耗尽停止提交，按实际总秒数显示剩余额度", () => {
  const quota = {
    maxUses: 4,
    usedUses: 2,
    maxMinutes: 3,
    usedSeconds: 118.4,
    maxMinutesPerTask: 1,
  };
  assert.deepEqual(speechBalance(quota), {
    uses: 2,
    time: "1 分 1 秒",
    exhausted: false,
  });
  assert.equal(speechBalance({ ...quota, usedUses: 4 }).exhausted, true);
  assert.equal(speechBalance({ ...quota, usedSeconds: 180 }).exhausted, true);
  assert.equal(
    speechBalance({ ...quota, usedSeconds: 179.4 }).time,
    "不足 1 秒",
  );
});
