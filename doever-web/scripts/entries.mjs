import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const html = readFileSync("dist/index.html", "utf8");
const catalog = JSON.parse(readFileSync("src/catalog.json", "utf8"));
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const p of catalog.filter(
  (p) => p.published && p.platforms.includes("web"),
)) {
  if (!/^[a-z0-9-]+$/.test(p.slug)) throw Error("工具路径无效");
  const title = escape(p.title) + " · DoEver.",
    desc = escape(p.description);
  const data = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: p.title,
    description: p.description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    inLanguage: "zh-CN",
  };
  const page = html
    .replace(/<title>.*?<\/title>/, "<title>" + title + "</title>")
    .replace(
      /<meta name="description".*?>/,
      '<meta name="description" content="' + desc + '">',
    )
    .replace(
      "</head>",
      `
<meta data-tool property="og:title" content="${title}">
<meta data-tool property="og:description" content="${desc}">
<meta data-tool property="og:type" content="website">
<meta data-tool property="og:image" content="/portfolio/${escape(p.cover)}.svg">
<meta data-tool name="keywords" content="${escape(p.keywords)}">
<script data-tool type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script></head>`,
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root"><h1>${escape(p.title)}</h1><p>${desc}</p></div>`,
    );
  mkdirSync("dist/" + p.slug, { recursive: true });
  writeFileSync("dist/" + p.slug + "/index.html", page);
}
mkdirSync("dist/agent/admin", { recursive: true });
writeFileSync(
  "dist/agent/admin/index.html",
  html.replace("</head>", '<meta name="robots" content="noindex"></head>'),
);
