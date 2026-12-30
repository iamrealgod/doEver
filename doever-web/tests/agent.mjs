import { test } from "node:test";
import assert from "node:assert/strict";
import {
  catalog,
  deploymentModels,
  intent,
  contextFor,
  generationLabel,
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
});

import { readAgentStream, readTwinStream } from "../src/utils/agentStream.ts";
import {
  generationOptions,
  compatibleFiles,
  generationPayload,
  libraryGroups,
  workStatus,
  worksByPosition,
} from "../src/pages/agent/generation.ts";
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
test("创作只展示任务阶段，不预估百分比", () => {
  for (const [status, label] of Object.entries({
    queued: "等待生成",
    designing: "创意设计中",
    failed: "生成失败",
    ready: "生成成功",
  }))
    assert.equal(generationLabel({ status }), label);
  assert.equal(
    generationLabel({ kind: "video", status: "running" }),
    "正在生成视频",
  );
  assert.equal(
    generationLabel({ kind: "image", status: "sending", retryOf: "id" }),
    "正在重新生成",
  );
});
test("模型能力约束，跨模式及跨模型不复用不兼容素材", () => {
  const models = [
    {
      id: "img",
      ready: true,
      kind: "image",
      capability: {
        ratios: ["1:1"],
        resolutions: ["2K"],
        backgrounds: ["auto"],
        reference: true,
      },
    },
    {
      id: "movie",
      ready: true,
      kind: "video",
      capability: {
        ratios: ["16:9"],
        resolutions: ["720P"],
        durations: [5, 10],
      },
    },
    {
      id: "i2v",
      ready: true,
      kind: "video",
      capability: {
        ratios: ["auto"],
        resolutions: ["720P", "1K"],
        durations: [3, 5, 10],
        firstFrame: true,
        lastFrame: true,
        requiresReference: true,
      },
    },
  ];
  const frames = {
    reference: new File(["a"], "a"),
    lastFrame: new File(["b"], "b"),
  };
  const movie = generationOptions(models, "video", {
    ratio: "1:1",
    background: "auto",
    duration: 12,
  });
  assert.deepEqual(movie.value, {
    model: "movie",
    ratio: "16:9",
    resolution: "720P",
    duration: 5,
  });
  assert.deepEqual(compatibleFiles(movie, frames), {});
  const clip = generationOptions(models, "video", {
    model: "i2v",
    duration: 10,
    resolution: "1K",
  });
  assert.deepEqual(compatibleFiles(clip, frames), frames);
  assert.equal(clip.value.duration, 10);
  const form = generationPayload(clip.value, frames);
  assert.deepEqual([...form.keys()], ["job", "reference", "lastFrame"]);
  const img = generationOptions(models, "image", clip.value);
  assert.equal(compatibleFiles(img, frames).lastFrame, undefined);
  assert.equal(img.value.duration, undefined);
  assert.deepEqual(
    generationPayload(
      { id: "i", thread: "a", retryOf: "b", position: 1, prompt: "secret" },
      frames,
    ),
    { id: "i", thread: "a", retryOf: "b", position: 1 },
  );
});
test("作品按原消息位置排列，保留旧作品", () => {
  const w = [
    { position: 0, created: "2025-01-03" },
    { created: "2025-01-01" },
    { position: 0, created: "2025-01-02" },
  ];
  const groups = worksByPosition(w, 2);
  assert.deepEqual(groups.get(0), [w[2], w[0]]);
  assert.deepEqual(groups.get(2), [w[1]]);
});

test("资产库按本地日期归组，切换类型和排序不改变原列表", () => {
  const now = new Date(2026, 0, 3, 12).getTime();
  const image = (day, hour = 0) => ({
    kind: "image",
    created: new Date(2026, 0, day, hour).toISOString(),
  });
  const early = image(3);
  const late = image(3, 10);
  const yesterday = image(2, 23);
  const first = image(1);
  const last = image(0);
  const video = { ...early, kind: "video" };
  const works = Object.freeze([early, video, first, yesterday, last, late]);
  const groups = (order, kind = "image") =>
    libraryGroups(works, kind, "all", "all", order, now);
  assert.deepEqual(groups("newest"), [
    { label: "今天", works: [late, early] },
    { label: "昨天", works: [yesterday] },
    { label: "1月1日", works: [first] },
    { label: "2025年12月31日", works: [last] },
  ]);
  assert.deepEqual(
    groups("oldest").flatMap((g) => g.works),
    [last, first, yesterday, early, late],
  );
  assert.deepEqual(groups("newest", "video"), [
    { label: "今天", works: [video] },
  ]);
});

test("资产库筛选含今天的自然日，区分进行中、失败和过期", () => {
  const now = new Date(2026, 2, 10, 12).getTime();
  const works = [0, 1, 6, 7, 29, 30].map((days) => ({
    kind: "video",
    created: new Date(2026, 2, 10 - days).toISOString(),
    status: "ready",
  }));
  const select = (period, status = "all") =>
    libraryGroups(works, "video", status, period, "newest", now).flatMap(
      (g) => g.works,
    );
  assert.deepEqual(select("today"), works.slice(0, 1));
  assert.deepEqual(select("7"), works.slice(0, 3));
  assert.deepEqual(select("30"), works.slice(0, 5));
  works[0].expires = new Date(now).toISOString();
  works[1].status = "running";
  works[2].status = "failed";
  assert.deepEqual(select("7", "expired"), [works[0]]);
  assert.deepEqual(select("7", "pending"), [works[1]]);
  assert.deepEqual(select("7", "failed"), [works[2]]);
  assert.deepEqual(select("7", "ready"), []);
  assert.equal(workStatus(works[0], now - 1), "ready");
  assert.equal(workStatus({ status: "expired" }, now), "expired");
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
