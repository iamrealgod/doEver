import { useShareAppMessage, useShareTimeline } from "@tarojs/taro";
import catalog from "../catalog.json";
export function useToolShare(slug: string, query = "") {
  const tool = catalog.find((p) => p.slug === slug);
  const imageUrl = tool ? require("../icons/" + tool.icon + ".png") : undefined;
  const title = tool ? tool.title + " · DoEver" : "DoEver · 随手可用的小工具";
  useShareAppMessage(() => ({
    imageUrl,
    title,
    path: (tool?.mini || "/pages/home/index") + (query ? "?" + query : ""),
  }));
  useShareTimeline(() => ({ imageUrl, title, query }));
}
