import assert from "node:assert/strict";
import test from "node:test";
import {
  blank,
  parseEntry,
  readEntries,
  saveAgentNote,
  tags,
  writeEntry,
  writingKey,
  writingText,
} from "../src/utils/notes.ts";
import { draw, themes, questions } from "../src/utils/random.ts";

function storage(t) {
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return values.size;
      },
      key: (i) => Array.from(values.keys())[i],
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  });
}

test("助手便签存到本机，隔离答案簿，保存冲突时不覆盖内容", (t) => {
  storage(t);
  const key = writingKey("notes");
  const id = saveAgentNote("一起看星星 #心愿");
  const old = readEntries(key).entries[0];
  assert.equal(old.id, id);
  assert.equal(old.text, "一起看星星 #心愿");
  assert.equal(readEntries(writingKey("random")).entries.length, 0);
  writeEntry(key, { ...old, text: "新版本" });
  assert.equal(writeEntry(key, old), null);
  assert.equal(writeEntry(key, old, true), null);
  assert.equal(readEntries(key).entries[0].text, "新版本");
  assert.throws(() => saveAgentNote("   "), /请先/);
  assert.throws(() => saveAgentNote("字".repeat(50001)), /最多/);
  localStorage.setItem(key + "bad", "{");
  assert.ok(readEntries(key).warning);
  assert.equal(readEntries(key).entries.length, 1);
  localStorage.setItem = () => {
    throw new Error();
  };
  assert.throws(() => saveAgentNote("未写入"), /未能写入/);
});

test("颜色和标签校验，导出保留问题、中文、空行", () => {
  assert.equal(parseEntry(JSON.stringify({ ...blank(), color: 5 })), null);
  assert.deepEqual(tags("#灵感 abc#hash #灵感\n#2026 #笔记-2！"), [
    "#灵感",
    "#2026",
    "#笔记-2",
  ]);
  assert.ok(
    writingText([{ ...blank("问？"), text: "行一\n\n行三" }]).includes(
      "问？\n行一\n\n行三",
    ),
  );
});

test("每个主题抽完一轮不重样，换轮不连抽同题", () => {
  for (const theme of themes) {
    const size =
      theme === themes[0]
        ? questions.length
        : questions.filter((q) => q.theme === theme).length;
    let seen = [];
    for (let i = 0; i < size; i++) seen = draw(theme, seen).seen;
    assert.equal(new Set(seen).size, size);
    assert.notEqual(draw(theme, seen).question, seen.at(-1));
  }
});
