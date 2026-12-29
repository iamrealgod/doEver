import catalog from "./catalog.json" with { type: "json" };

const tools = catalog
  .filter((p) => p.platforms.includes("web"))
  .sort((a, b) => a.order - b.order);
const twin = {
  slug: "twin",
  title: "AI 分身",
  category: "创意",
  description: "问问刘飞做过哪些项目，怎么用 AI 写代码。",
  keywords: "AI分身 刘飞 个人分身 对话 聊天 工作经历 twin",
  published: true,
  path: null,
};

// 分身参与作品编号和排序，仅有独立页面的工具参与路由。
export const galleryProjects = [tools[0], twin, ...tools.slice(1)].map(
  (p, i) => ({
    ...p,
    id: String(i + 1).padStart(3, "0"),
    coverSrc: p.path === null ? "/twin.svg" : `/portfolio/${p.cover}.svg`,
  }),
);
export const projects = galleryProjects.filter((p) => p.path !== null);
