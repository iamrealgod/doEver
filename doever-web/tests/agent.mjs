import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalog,
  deploymentModels,
  intent,
  contextFor,
  creativePrompt,
  presets,
} from "../src/pages/agent/data.ts";

test("纯云端部署隐藏两种本机模型，保留云端和自定义模型", () => {
  const all = [...catalog, { id: "custom-demo", kind: "chat", ready: true }];
  const ids = deploymentModels(all, true).map((m) => m.id);
  assert.ok(!ids.includes("ollama") && !ids.includes("local"));
  assert.ok(ids.includes("qwen-plus") && ids.includes("custom-demo"));
  assert.equal(deploymentModels(all, false).length, ids.length + 2);
});

test("本机对话即使已同步，转至服务端模型仍只发送选中消息", () => {
  const messages = [
    { role: "user", content: "不公开" },
    { role: "assistant", content: "可分享" },
  ];
  for (const sync of [false, true]) {
    for (const model of ["deepseek", "ollama", "custom-example"]) {
      const thread = { model, local: true, sync, messages };
      assert.deepEqual(contextFor(thread, []), []);
      assert.deepEqual(contextFor(thread, [1]), [messages[1]]);
    }
  }
  assert.deepEqual(
    contextFor({ model: "local", local: true, messages }, []),
    messages,
  );
});
test("预设角色和独立创作模式", () => {
  assert.equal(new Set(presets.map((r) => r.name)).size, 8);
  assert.equal(intent("帮我画一张雪山图"), "image");
  assert.equal(intent("制作一个旅行短片"), "video");
  assert.equal(intent("如何提高代码可读性？"), "chat");
  assert.match(
    creativePrompt("video", "制作一段视频：海边日落"),
    /海边日落.*5 秒/,
  );
});

import { readAgentStream, readTwinStream } from "../src/utils/agentStream.ts";
import { workProgress } from "../src/pages/agent/data.ts";
function fragmented(s) {
  const bytes = new TextEncoder().encode(s);
  return new ReadableStream({
    start(c) {
      for (let i = 0; i < bytes.length; i += 2)
        c.enqueue(bytes.slice(i, i + 2));
      c.close();
    },
  });
}
test("分身只显示阶段与答案，保留最终的追问和上下文", async () => {
  const reply = {
    answer: "示例",
    topic: "lf-001",
    context: "9d803e08-6654-473e-b39c-593af77d732d",
    suggestions: ["有哪些难点？"],
  };
  const frames = [
    { phase: "intent", text: "隐藏内容" },
    { phase: "search" },
    { phase: "compose" },
    { phase: "answer", text: "示" },
    { phase: "answer", text: "例" },
    { phase: "done", reply },
  ].map((data) =>
    JSON.stringify({ code: 0, message: "", traceId: "id", data }),
  );
  const events = [];
  const result = await readTwinStream(fragmented(frames.join("\r\n")), (e) =>
    events.push(e),
  );
  assert.deepEqual(result, reply);
  assert.deepEqual(events, [
    { phase: "intent" },
    { phase: "search" },
    { phase: "compose" },
    { phase: "answer", text: "示" },
    { phase: "answer", text: "例" },
  ]);
});
test("分身缺少最终回复或遇到业务异常时不使用部分结果", async () => {
  const read = (s) => readTwinStream(fragmented(s), () => {});
  await assert.rejects(
    read('{"code":0,"data":{"phase":"answer","text":"半句"}}'),
    /中断/,
  );
  await assert.rejects(read('{"code":0,"data":{"phase":"done"}}'), /中断/);
  await assert.rejects(read('{"code":14001,"data":null}'), /新对话/);
  await assert.rejects(read('{"code":40000,"data":null}'), /重试/);
});
test("流式协议跨 UTF-8 边界、尾行无换行和中断", async () => {
  const events = [],
    frame = (phase, text) => JSON.stringify({ code: 0, data: { phase, text } });
  assert.equal(
    await readAgentStream(
      fragmented(
        [
          frame("answer", "你好"),
          frame("answer", "🧡"),
          frame("done", ""),
        ].join("\n"),
      ),
      false,
      (e) => events.push(e.phase),
    ),
    "你好🧡",
  );
  assert.deepEqual(events, ["answer", "answer", "done"]);
  await assert.rejects(
    readAgentStream(fragmented(frame("answer", "半句")), false, () => {}),
    /中断/,
  );
  await assert.rejects(
    readAgentStream(
      fragmented('{"code":13002,"message":"额度不足"}'),
      false,
      () => {},
    ),
    /额度不足/,
  );
});
test("本机 Ollama 仅回传思考状态和正文", async () => {
  const events = [];
  const body = [
    { message: { thinking: "private" } },
    { message: { content: "结果" }, done: true },
  ]
    .map((x) => JSON.stringify(x))
    .join("\n");
  assert.equal(
    await readAgentStream(fragmented(body), true, (e) => events.push(e)),
    "结果",
  );
  assert.equal(events[0].phase, "thinking");
  assert.doesNotMatch(JSON.stringify(events), /private/);
});
test("创作进度与阶段一致，估算不会提前显示完成", () => {
  for (const kind of ["image", "video"]) {
    const work = {
      kind,
      status: "running",
      created: new Date(0).toISOString(),
    };
    assert.ok(workProgress(work, 5000) < workProgress(work, 35000));
    assert.ok(workProgress(work, 99999999) < 100);
    assert.equal(workProgress({ ...work, archiving: true }, 50000), 97);
    assert.equal(workProgress({ ...work, status: "ready" }, 50000), 100);
  }
});

test("工具事件按序展示且不混入回答", async () => {
  const events = [];
  const body = ["step", "answer", "done"]
    .map((phase) =>
      JSON.stringify({
        code: 0,
        data: { phase, text: phase === "step" ? "查询天气" : "晴" },
      }),
    )
    .join("\n");
  const answer = await readAgentStream(fragmented(body), false, (e) =>
    events.push(e.phase),
  );
  assert.equal(answer, "晴");
  assert.deepEqual(events, ["step", "answer", "done"]);
});
