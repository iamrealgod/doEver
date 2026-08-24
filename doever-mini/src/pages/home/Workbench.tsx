import Taro from "@tarojs/taro";
import { View, Text } from "@tarojs/components";
import { useState } from "react";
import {
  Icon,
  Tabs,
  TaskRow,
  Tool,
  Top,
  Wave,
  tools,
} from "../../components/Ui";
import { useTasks } from "../../hooks/useTasks";
import { cache } from "../../utils/cache";
import { clock, allTasks, openTask, reader } from "../../utils/speech";
export default function Home() {
  const { items, last, error, refresh } = useTasks(true);
  const [pins, setPins] = useState(cache.get<number[]>("pins") || [0, 1, 2]);
  async function edit() {
    const res = await Taro.showActionSheet({
      itemList: tools.map(
        (name, i) => (pins.includes(i) ? "移除 · " : "添加 · ") + name,
      ),
    }).catch(() => null);
    if (!res) return;
    const i = res.tapIndex,
      next = pins.includes(i) ? pins.filter((x) => x !== i) : [...pins, i];
    cache.set("pins", next);
    setPins(next);
  }
  return (
    <View className="root">
      <Top />
      <View className="row heading">
        <Text>工作台</Text>
        <View className="hit" onClick={allTasks}>
          <Icon name="search" />
        </View>
      </View>
      <View
        className="hero row"
        onClick={() => (last ? openTask(last.id, true) : void reader())}
      >
        <View className="grow">
          <View className="hint">{last ? "继续收听" : "文字转语音"}</View>
          <View className="hero-title truncate">
            {last?.title || "开始第一次朗读"}
          </View>
          <Wave small peaks={last?.waveform} />
          <View className="hint">
            {last
              ? clock(last.position) + " / " + clock(last.duration)
              : "输入文字，选择喜欢的音色"}
          </View>
        </View>
        <View className="circle">
          <View className="triangle" />
        </View>
      </View>
      <View className="row section">
        <Text>常用工具</Text>
        <Text className="link" onClick={edit}>
          编辑
        </Text>
      </View>
      <View className="grid">
        {[...pins, 3].map((i) => (
          <Tool key={i} index={i} add={edit} />
        ))}
      </View>
      <View className="row section">
        <Text>最近任务</Text>
        <Text className="link" onClick={allTasks}>
          全部 ›
        </Text>
      </View>
      <View className="panel">
        {items.slice(0, 3).map((t) => (
          <TaskRow onDeleted={() => void refresh()} key={t.id} task={t} />
        ))}
        {(error || !items.length) && (
          <View
            className="empty"
            onClick={() =>
              error ? Taro.reLaunch({ url: "/pages/profile/index" }) : reader()
            }
          >
            {error || "还没有任务，去生成第一段语音"}
          </View>
        )}
      </View>
      <Tabs current="home" />
    </View>
  );
}
