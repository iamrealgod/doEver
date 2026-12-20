import { ToolInput } from "../../components/ToolField";
import { View, Text, Slider, Button } from "@tarojs/components";
import Taro, { useDidHide, useDidShow, useRouter } from "@tarojs/taro";
import { useState, useEffect } from "react";
import { clocks, matches, plan, restore } from "../../utils/world";
import { cache } from "../../utils/cache";
import { useToolShare } from "../../hooks/useToolShare";
function load(shared?: string) {
  try {
    return restore(
      shared ? decodeURIComponent(shared).split(",") : cache.get("cities"),
    );
  } catch {
    return restore(null);
  }
}
export default function World() {
  const params = useRouter().params;
  const [names, set] = useState(() => load(params.cities)),
    [now, tick] = useState(Date.now),
    [offset, move] = useState(0),
    [q, query] = useState(""),
    [visible, show] = useState(true);
  useToolShare("time", "cities=" + encodeURIComponent(names.join(",")));
  useDidShow(() => {
    tick(Date.now());
    show(true);
  });
  useDidHide(() => show(false));
  useEffect(() => {
    if (!visible) return;
    const timer = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, [visible]);
  function change(next: string[]) {
    set(next);
    query("");
    try {
      cache.set("cities", next);
    } catch {
      void Taro.showToast({ title: "保存城市失败", icon: "none" });
    }
  }
  const rows = clocks(names, now + offset * 60000),
    options = matches(names, q);
  return (
    <View>
      <View className="row">
        <Text className="strong">
          {offset ? offset / 60 + " 小时" : "现在"}
        </Text>
        <Text
          className="link"
          style={{ padding: "16px" }}
          onClick={() => {
            tick(Date.now());
            move(0);
          }}
        >
          回到现在
        </Text>
      </View>
      <Slider
        min={-720}
        max={1440}
        step={15}
        value={offset}
        activeColor="#ff5c00"
        onChanging={(e) => move(e.detail.value)}
        onChange={(e) => move(e.detail.value)}
      />
      <View className="note">
        {rows.every((c) => c.work) ? "都在办公时段" : "未全部处于办公时段"} ·
        周一至五 09–18 时
      </View>
      {rows.map((c, i) => (
        <View
          key={c.name}
          style={{
            background: c.sky,
            color: c.night ? "white" : "#101010",
            borderRadius: "16px",
            padding: "16px",
            marginTop: "12px",
          }}
        >
          <View className="row">
            <Text className="strong">
              {c.name} · {i ? c.diff : "基准"}
            </Text>
            {rows.length > 1 && (
              <Text
                style={{ padding: "12px" }}
                onClick={() => change(names.filter((n) => n !== c.name))}
              >
                移除
              </Text>
            )}
          </View>
          <View style={{ fontSize: "48px", fontWeight: "600" }}>{c.time}</View>
          <View>
            {c.date} · {c.utc}
          </View>
        </View>
      ))}
      <Button
        className="primary"
        onClick={() =>
          void Taro.setClipboardData({
            data: plan(rows),
            fail: () =>
              void Taro.showToast({ title: "复制失败", icon: "none" }),
          })
        }
      >
        复制时间方案
      </Button>
      {names.length < 8 ? (
        <>
          <ToolInput
            className="field blue"
            placeholder="搜索并添加城市"
            value={q}
            onInput={(e) => query(e.detail.value)}
          />
          <View style={{ display: "flex", flexWrap: "wrap" }}>
            {options.map((c) => (
              <Text
                key={c.name}
                style={{ padding: "16px 12px" }}
                onClick={() => change([...names, c.name])}
              >
                + {c.name}
              </Text>
            ))}
            {!options.length && "没有可添加的匹配城市"}
          </View>
        </>
      ) : (
        "最多对照 8 座城市"
      )}
    </View>
  );
}
