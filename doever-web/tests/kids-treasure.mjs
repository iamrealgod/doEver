import { test } from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import {
  audioClips,
  locations,
  maps,
  newGame,
  collect,
  replay,
  restore,
  steps,
} from "../src/pages/kids/treasure/game.ts";

test("英语寻宝的地图词汇不重复，每件宝物有完整双语线索和有效位置", () => {
  assert.equal(new Set(locations).size, 13);
  assert.equal(maps.length, locations.length);
  assert.equal(new Set(maps.flat().map(([word]) => word)).size, 130);
  for (const list of maps) {
    assert.equal(list.length, 2 * steps);
    for (const [word, label, riddle, clue, x, y, size] of list) {
      assert.match(word, /^[a-z]+$/);
      assert.match(riddle, /^[A-Za-z ,.]+$/);
      assert.ok(label && clue);
      assert.ok(Math.min(x, y, 100 - x, 100 - y) >= size / 2);
    }
  }
});

test("每个单词和英文谜语都有独立的美式英语音频", () => {
  assert.equal(audioClips.size, maps.flat().length * 2);
  assert.equal(new Set(audioClips.values()).size, audioClips.size);
  for (const [word, , riddle] of maps.flat()) {
    for (const [text, suffix] of [
      [word, ""],
      [riddle, "-clue"],
    ]) {
      const path = audioClips.get(text);
      assert.equal(path, `/kids/treasure/en-US-v2/${word}${suffix}.mp3`);
      assert.ok(
        statSync(new URL("../public" + path, import.meta.url)).size > 0,
      );
    }
  }
});

test("三图旧存档保留玩法、邮票与当前轮次，新增地图可以直接开始", () => {
  const old = collect({ ...newGame(), place: 2, mode: 2 }, "moon");
  old.rounds = old.rounds.slice(0, 3);
  const restored = restore(JSON.stringify(old));
  assert.deepEqual(restored, {
    ...old,
    rounds: [...old.rounds, ...newGame().rounds.slice(3)],
  });
  assert.equal(collect({ ...restored, place: 3 }, "banana").rounds[3].found, 1);
  assert.deepEqual(restore(JSON.stringify({ ...old, place: 3 })), newGame());
});

test("错点、重复点击、自由点读不会推进关卡，各地图进度独立", () => {
  const game = newGame();
  const [word, next] = game.rounds[0].words;
  const exploring = { ...game, mode: 3 };
  assert.equal(collect(exploring, word), exploring);
  assert.equal(collect(game, next), game);
  const after = collect(game, word);
  assert.equal(collect(after, word), after);
  assert.deepEqual(after.stamps, [word]);
  const other = collect(
    { ...after, place: 1, mode: 2 },
    after.rounds[1].words[0],
  );
  assert.deepEqual(
    other.rounds.map((r) => r.found),
    maps.map((_, i) => (i < 2 ? 1 : 0)),
  );
  assert.deepEqual(restore(JSON.stringify(other)), other);
});

test("每张地图两轮集齐邮票，继续挑战有新组合，复习不重复收集", () => {
  let game = newGame();
  for (let place = 0; place < maps.length; place++) {
    game = { ...game, place };
    for (let round = 0; round < 4; round++) {
      const { words } = game.rounds[place];
      assert.equal(new Set(words).size, steps);
      for (const word of words) game = collect(game, word);
      assert.equal(game.rounds[place].found, steps);
      assert.equal(
        game.stamps.length,
        (place * 2 + Math.min(round + 1, 2)) * steps,
      );
      game = replay(game);
      assert.equal(game.rounds[place].found, 0);
      assert.ok(
        game.rounds[place].words.filter((w) => !words.includes(w)).length >= 2,
      );
      assert.deepEqual(restore(JSON.stringify(game)), game);
    }
  }
});

test("存档损坏、越界、错图或重复词会回到第一张地图", () => {
  const game = newGame(),
    first = game.rounds[0];
  for (const invalid of [
    null,
    "{",
    "[]",
    ...[
      { place: maps.length },
      { rounds: game.rounds.slice(0, 4) },
      { mode: null },
      { stamps: ["ghost"] },
      ...[
        { ...first, found: 1 },
        { ...first, found: -1 },
        game.rounds[1],
        { ...first, words: Array(5).fill("crab") },
      ].map((r) => ({ rounds: [r, ...game.rounds.slice(1)] })),
    ].map((v) => JSON.stringify({ ...game, ...v })),
  ]) {
    assert.deepEqual(restore(invalid), newGame());
  }
});
