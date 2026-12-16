import { IgnorePlugin } from "webpack";
import { defineConfig } from "@tarojs/cli";
export default defineConfig({
  projectName: "doever-mini",
  defineConstants: {
    WEB_BASE_URL: JSON.stringify(
      process.env.TARO_APP_WEB_URL ||
        (process.env.NODE_ENV === "production"
          ? "https://example.com"
          : "http://127.0.0.1:5173"),
    ),
    API_BASE_URL: JSON.stringify(
      process.env.TARO_APP_API_URL ||
        (process.env.NODE_ENV === "production"
          ? "https://example.com/api"
          : "http://127.0.0.1:18080/api"),
    ),
  },
  designWidth: 750,
  sourceRoot: "src",
  outputRoot: "dist",
  framework: "react",
  compiler: { type: "webpack5", prebundle: { enable: false } },
  mini: {
    webpackChain(chain) {
      chain
        .plugin("skip-moment-locales")
        .use(IgnorePlugin, [
          { resourceRegExp: /^\.\/locale$/, contextRegExp: /moment/ },
        ]);
    },
  },
  plugins: ["@tarojs/plugin-platform-weapp"],
});
