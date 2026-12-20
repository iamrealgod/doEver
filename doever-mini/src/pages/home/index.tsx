import { ToolInput } from "../../components/ToolField";
import Taro from "@tarojs/taro";
import { View, Image, Text } from "@tarojs/components";
import { useState } from "react";
import { Icon, Tabs, Top } from "../../components/Ui";
import catalog from "../../catalog.json";
import { cache } from "../../utils/cache";
import { useToolShare } from "../../hooks/useToolShare";
import "./index.css";
const tools = catalog
  .filter((p) => p.published && p.platforms.includes("mini") && p.mini)
  .sort((a, b) => a.order - b.order);
function read(key: string) {
  try {
    const ids = cache.get<string[]>(key);
    if (Array.isArray(ids))
      return ids.filter((id) => tools.some((p) => p.slug === id));
  } catch {
    /* 缓存不可用时仍可浏览 */
  }
  return [];
}
export default function Home() {
  useToolShare("home");
  const [q, setQ] = useState(""),
    [tab, select] = useState("全部"),
    [stars, star] = useState(() => read("stars")),
    [recent, visit] = useState(() => read("recent"));
  function save(key: string, ids: string[]) {
    try {
      cache.set(key, ids);
    } catch {
      void Taro.showToast({ title: "本次更改仅当前有效", icon: "none" });
    }
  }
  const items = (
    tab === "最近"
      ? recent.flatMap((id) => tools.filter((t) => t.slug === id))
      : tools
  ).filter(
    (t) =>
      (tab === "全部" ||
        tab === "最近" ||
        tab === t.category ||
        (tab === "收藏" && stars.includes(t.slug))) &&
      [t.slug, t.title, t.description, t.keywords, t.category]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <View className="root directory">
      <Top />
      <View className="heading">
        随手工具<Text style={{ color: "#ff5c00" }}>.</Text>
      </View>
      <View className="row finder">
        <Icon name="search" />
        <ToolInput
          className="grow"
          placeholder="搜索工具或用途"
          value={q}
          onInput={(e) => setQ(e.detail.value)}
        />
        {q && <Text onClick={() => setQ("")}>清空</Text>}
      </View>
      <View className="choices">
        {["全部", "收藏", "最近", ...new Set(tools.map((t) => t.category))].map(
          (c) => (
            <Text
              key={c}
              className={tab === c ? "chosen" : ""}
              onClick={() => select(c)}
            >
              {c}
            </Text>
          ),
        )}
      </View>
      {items.map((t) => {
        const liked = stars.includes(t.slug);
        return (
          <View key={t.slug} className="row entry">
            <View
              className="row grow"
              onClick={() =>
                void Taro.navigateTo({
                  url: t.mini,
                  success: () => {
                    const next = [
                      t.slug,
                      ...recent.filter((id) => id !== t.slug),
                    ].slice(0, 12);
                    visit(next);
                    save("recent", next);
                  },
                  fail: () =>
                    void Taro.showToast({
                      title: "打开失败，请重试",
                      icon: "none",
                    }),
                })
              }
            >
              <Image
                className="thumb"
                mode="aspectFill"
                src={require("../../icons/" + t.icon + ".png")}
              />
              <View className="grow">
                <View className="strong">{t.title}</View>
                <View className="hint">{t.description}</View>
              </View>
            </View>
            <View
              className="mark"
              aria-label={liked ? "取消收藏" : "收藏"}
              style={{ color: liked ? "#ad3900" : "#565653" }}
              onClick={() => {
                const next = liked
                  ? stars.filter((id) => id !== t.slug)
                  : [...stars, t.slug];
                star(next);
                save("stars", next);
              }}
            >
              {liked ? "★" : "☆"}
            </View>
          </View>
        );
      })}
      {!items.length && (
        <View
          className="empty"
          onClick={() => {
            select("全部");
            setQ("");
          }}
        >
          暂无工具 · 查看全部 ›
        </View>
      )}
      <Tabs current="home" />
    </View>
  );
}
