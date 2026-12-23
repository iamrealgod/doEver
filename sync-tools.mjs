// Web 是共享源码的维护入口。只在开发时同步，各端构建不依赖彼此。
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const files = [
  "catalog.json",
  "utils/qr.ts",
  "utils/units.ts",
  "utils/world.ts",
  "utils/compress.ts",
  "utils/portrait.ts",
  "utils/ledger.ts",
  "utils/inventory.ts",
  "utils/location.ts",
  "utils/inventory/types.ts",
  "hooks/useInventory.ts",
];
const tools = JSON.parse(readFileSync("doever-web/src/catalog.json", "utf8"));
const ids = new Set();
const config = readFileSync("doever-mini/src/app.config.ts", "utf8");
for (const p of tools) {
  if (
    ids.has(p.slug) ||
    !/^[-a-z0-9]+$/.test(p.slug) ||
    p.path !== "/" + p.slug + "/"
  )
    throw Error("检查工具标识或路径 " + p.slug);
  ids.add(p.slug);
  if (!p.published) continue;
  if (
    p.platforms.includes("web") &&
    !existsSync("doever-web/src/pages/tools/" + p.slug + ".tsx")
  )
    throw Error("缺少 Web 页面 " + p.slug);
  if (p.platforms.includes("mini")) {
    const [, root, ...parts] = p.mini.split("/");
    if (
      !existsSync("doever-mini/src" + p.mini + ".tsx") ||
      !existsSync("doever-mini/src/icons/" + p.icon + ".png") ||
      !config.includes('"' + root + '"') ||
      !config.includes('"' + parts.join("/") + '"')
    )
      throw Error("检查小程序分包、图标 " + p.slug);
  }
}
for (const f of files) {
  sync(readFileSync("doever-web/src/" + f), "doever-mini/src/" + f);
}

const ios = "doever-ios/DoEver/Resources/";
const nativeTools = tools.filter(p => p.published && p.platforms.includes("mini"));
sync(Buffer.from(JSON.stringify(nativeTools, null, 2) + "\n"), ios + "catalog.json");
for (const { icon } of nativeTools) {
  sync(readFileSync("doever-mini/src/icons/" + icon + ".png"), ios + icon + ".png");
}

// 读取 TS 模块需要 Web 依赖。发布前的常规 --check 在 npm ci 之前运行。
if (process.argv.includes("--ios-data")) {
  const { units } = await import("./doever-web/src/utils/units.ts");
  const { cities } = await import("./doever-web/src/utils/world.ts");
  sync(Buffer.from(JSON.stringify({ units, cities }, null, 2) + "\n"), ios + "reference.json");
}

function sync(src, target) {
  if (process.argv.includes("--check")) {
    if (!existsSync(target) || !src.equals(readFileSync(target)))
      throw Error("请同步 " + target);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, src);
  }
}
