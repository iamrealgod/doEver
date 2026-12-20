// Web 是共享源码的维护入口。只在开发时同步，两端构建不依赖彼此。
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
  const src = readFileSync("doever-web/src/" + f),
    target = "doever-mini/src/" + f;
  if (process.argv.includes("--check")) {
    if (!src.equals(readFileSync(target))) throw Error("请同步 " + f);
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, src);
  }
}
