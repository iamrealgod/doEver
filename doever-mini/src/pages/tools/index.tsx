import { ToolInput } from "../../components/ToolField";
import { View } from "@tarojs/components";
import { useState } from "react";
import { Tabs, Tool, tools, Top } from "../../components/Ui";
export default function Tools() {
  const [key, setKey] = useState("");
  const matches = (name: string, i: number) =>
    name.includes(key) || (i === 2 && "录音转文字".includes(key));
  return (
    <View className="root">
      <Top />
      <View className="heading">工具箱</View>
      <ToolInput
        className="field"
        placeholder="搜索工具"
        onInput={(e) => setKey(e.detail.value.trim())}
      />
      <View className="section">语音与文字</View>
      <View className="grid">
        {tools.map(
          (item, i) => matches(item, i) && <Tool key={item} index={i} />,
        )}
      </View>
      {!tools.some(matches) && <View className="empty">没有找到相关工具</View>}
      <Tabs current="tools" />
    </View>
  );
}
