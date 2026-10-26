import assert from "node:assert/strict";
import test from "node:test";
import {
  readArticle,
  excerpts,
  validateArticle,
} from "../src/utils/reading.ts";

test("纯文本目录识别章节，超长段落按句拆分，摘录不丢文字", () => {
  const content = "“今天的茶很香。”".repeat(100);
  const { blocks, outline } = readArticle(
    "茶馆\r\n第一章 清晨\r\n" + content,
    false,
  );
  assert.deepEqual(outline, [
    { index: 0, label: "茶馆" },
    { index: 1, label: "第一章 清晨" },
  ]);
  assert.ok(blocks.length > 3);
  assert.equal(
    blocks
      .slice(2)
      .map((b) => b.text)
      .join(""),
    content,
  );
  assert.equal(excerpts(blocks, [2, 0]), "茶馆\n\n" + blocks[2].text);
});

test("Markdown 摘录保留原始标记，代码中的 # 不进目录", () => {
  const { blocks, outline } = readArticle(
    "# 主题\n\n**重点**\n\n~~~sh\n# 示例\n~~~",
    true,
  );
  assert.equal(outline.length, 1);
  assert.equal(blocks[2].type, "code");
  assert.equal(excerpts(blocks, [1]), "**重点**");
});

test("导入拒绝空白、二进制和超过限制的文本", () => {
  for (const value of [" \r\n", "X\0T", "a".repeat(100001), "x\n".repeat(4000)])
    assert.throws(() => readArticle(value, false));
  assert.equal(validateArticle("图".repeat(100000)), "");
  assert.equal(readArticle("三🌲", false).size, 2);
});
