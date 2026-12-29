import type {
  AgentRole,
  AgentModel,
  AgentThread,
  AgentKind,
  AgentWork,
} from "@/types";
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
  ["wan2.7-t2v", "万相 2.7 文生视频", "video"],
  ["wan2.7-i2v-2026-04-25", "万相 2.7 图生视频", "video"],
].map(([id, name, kind]) => ({
  id,
  name,
  kind: kind as AgentKind,
  ready: true,
}));
export const kinds = { chat: "对话", image: "图片生成", video: "视频生成" };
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

export function generationLabel(work: AgentWork) {
  if (work.status === "ready") return "生成成功";
  if (work.status === "expired") return "文件已过期";
  if (work.status === "failed") return "生成失败";
  if (work.archiving) return "正在保存作品";
  if (work.retryOf) return "正在重新生成";
  if (work.status === "designing") return "创意设计中";
  if (work.status === "queued") return "等待生成";
  return work.kind === "video" ? "正在生成视频" : "正在生成图片";
}
