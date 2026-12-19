import type { AgentRole, AgentModel, AgentThread, AgentKind } from "@/types";
export const presets: AgentRole[] = [
  ["万能助手", "梳理需求，给出清晰、具体、可以执行的回答。", "✦"],
  ["编程专家", "审查代码和边界条件，给出可运行的示例和测试方法。", "</>"],
  ["设计师", "分析视觉层次、网格、配色和无障碍，给出具体设计方案。", "◐"],
  ["视频导演", "按时间组织分镜，描述镜头运动、场景和声音。", "▶"],
  ["文案大师", "根据受众和发布场景撰写自然简洁的文案。", "✎"],
  ["产品经理", "澄清目标，拆解用户故事、优先级与验收标准。", "◇"],
  ["翻译专家", "保留语气和术语，准确翻译，必要时解释歧义。", "文"],
  ["思维教练", "用启发式问题检验假设，梳理证据和选择。", "◎"],
].map(([name, prompt, avatar], i) => ({
  id: String(i),
  name,
  prompt,
  avatar,
  model: "",
}));
export const catalog: AgentModel[] = [
  ["deepseek", "DeepSeek", "chat"],
  ["qwen-plus", "千问 Plus", "chat"],
  ["qwen-flash", "千问 Flash", "chat"],
  ["ollama", "站主 Ollama", "chat"],
  ["local", "我的 Ollama", "chat"],
  ["qwen-image-2.0-pro", "Qwen Image", "image"],
  ["wan2.6-t2i", "万相 2.6", "image"],
  ["wan2.6-t2v", "万相 2.6", "video"],
].map(([id, name, kind]) => ({
  id,
  name,
  kind: kind as AgentKind,
  ready: true,
}));
export const kinds = { chat: "对话", image: "文生图", video: "文生视频" };
export function deploymentModels(models: AgentModel[], cloudOnly: boolean) {
  return cloudOnly
    ? models.filter((m) => m.id !== "ollama" && m.id !== "local")
    : models;
}
export const example = [
  "帮我把一个想法整理成产品方案",
  "设计一张海报，落日映照着层叠的山峦，极简剪纸风格",
  "镜头沿着云海缓慢上升，晨光穿透薄雾，电影质感",
];
export const empty = (): AgentThread => ({
  id: crypto.randomUUID(),
  title: "新对话",
  messages: [],
  model: "deepseek",
  role: "0",
  local: false,
  sync: false,
});
export function intent(s: string): AgentKind {
  if (/(?:生成|制作|做|创作|拍).{0,10}(?:视频|短片|动画)/i.test(s))
    return "video";
  if (
    /(?:生成|设计|绘制|做|创作).{0,10}(?:图|海报|插画|壁纸)|画一|帮我画/.test(s)
  )
    return "image";
  return "chat";
}
export function localThreads(
  owner: string,
  value?: AgentThread[],
): Promise<AgentThread[]> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("doever-agent", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("threads");
    req.onerror = () => reject(Error("浏览器无法打开本地记录"));
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("threads", value ? "readwrite" : "readonly"),
        s = tx.objectStore("threads");
      const op = value ? s.put(value, owner) : s.get(owner);
      tx.oncomplete = () => {
        db.close();
        resolve(value ?? op.result ?? []);
      };
      tx.onabort = () => {
        db.close();
        reject(Error("本机保存失败，请检查浏览器存储空间"));
      };
    };
  });
}

export function contextFor(thread: AgentThread, selected: number[]) {
  const crossing = thread.local && thread.model !== "local";
  return thread.messages
    .filter((_, i) => !crossing || selected.includes(i))
    .slice(-28);
}

export function creativePrompt(kind: "image" | "video", text: string) {
  const subject =
    text
      .trim()
      .replace(
        /^(?:请|帮我|请帮我)?(?:生成|制作|画|创作)(?:一张|一段|一个)?(?:图片|视频|图像|短片)?[：:，,\s]*/,
        "",
      ) || text;
  const suggestion =
    kind === "video"
      ? "5 秒连续镜头，保持主体一致，动作自然流畅。"
      : "突出主体，前后景层次分明，光影与配色协调。";
  return subject.length < 180 && !/分镜|构图|光影|镜头/.test(subject)
    ? subject + "。" + suggestion
    : subject;
}

export function workProgress(work: import("@/types").AgentWork, now: number) {
  if (work.status === "ready") return 100;
  if (work.status === "queued") return 3;
  if (work.archiving) return 97;
  const seconds = Math.max(
    0,
    (now - Date.parse(work.started ?? work.created)) / 1000,
  );
  const video = work.kind === "video";
  const elapsed = Number.isFinite(seconds) ? seconds : 0;
  return Math.min(
    video && work.status === "sending" ? 14 : 93,
    Math.round(8 + 86 * (1 - Math.exp(-elapsed / (video ? 110 : 28)))),
  );
}
