import Taro from "@tarojs/taro";
import { Image, View, Text } from "@tarojs/components";
import { Brand } from "./Brand";
import type { SpeechTask } from "../types";
import { useState } from "react";
import { stopDeleted } from "../utils/playback";
import {
  active,
  deleteTask,
  label,
  openTask,
  reader,
  toast,
} from "../utils/speech";
import home from "../icons/home.png";
import user from "../icons/user.png";
import search from "../icons/search.png";
import bookmark from "../icons/bookmark.png";
import clock from "../icons/clock.png";
import download from "../icons/download.png";
import copy from "../icons/copy.png";
import right from "../icons/chevron-right.png";
const icons = { home, user, search, bookmark, clock, download, copy, right };
export function Icon({ name }: { name: keyof typeof icons }) {
  return <Image className="icon" src={icons[name]} />;
}
export function Top() {
  const rect = Taro.getMenuButtonBoundingClientRect();
  return (
    <View
      className="brand-bar"
      style={{
        paddingTop: (rect.top || 48) + "px",
        height: (rect.height || 32) + "px",
      }}
    >
      <Brand />
    </View>
  );
}
export function Tabs({ current }: { current: string }) {
  return (
    <View className="tabs">
      {["home", "tools", "profile"].map((key, i) => (
        <View
          key={key}
          className={current === key ? "tab on" : "tab"}
          onClick={() => {
            if (key !== current)
              void Taro.reLaunch({ url: "/pages/" + key + "/index" });
          }}
        >
          {i === 1 ? (
            <View className="case" />
          ) : (
            <Icon name={i === 0 ? "home" : "user"} />
          )}
          <Text>{["工作台", "工具箱", "我的"][i]}</Text>
        </View>
      ))}
    </View>
  );
}
export function Wave({
  ratio = 0,
  small = false,
  peaks,
}: {
  ratio?: number;
  small?: boolean;
  peaks?: number[];
}) {
  const n = small ? 48 : 72;
  return (
    <View className={small ? "wave mini-wave" : "wave"}>
      {Array.from({ length: n }, (_, i) => (
        <View
          key={i}
          className={"bar " + (small || i / n <= ratio ? "orange" : "")}
          style={{
            height:
              (peaks?.[Math.floor((i * peaks.length) / n)] ??
                Math.round(
                  9 +
                    84 *
                      Math.abs(Math.sin(i * 0.85) * Math.sin(i * 0.157 + 0.32)),
                )) + "%",
          }}
        />
      ))}
      {!small && (
        <View className="needle" style={{ left: 100 * ratio + "%" }} />
      )}
    </View>
  );
}
export function Bars() {
  return (
    <View className="bars">
      {[12, 25, 40, 25, 12].map((h, i) => (
        <View key={i} style={{ height: h + "rpx" }} />
      ))}
    </View>
  );
}
export const tools = ["文字转语音", "图片转语音", "语音转文字"];
export function Tool({ index, add }: { index: number; add?: () => void }) {
  return (
    <View
      className="tool"
      onClick={() =>
        index === 0
          ? void reader()
          : index === 1
            ? void Taro.navigateTo({ url: "/tts/reader/index?image=1" })
            : index === 3
              ? add?.()
              : void Taro.navigateTo({ url: "/tts/transcribe/index" })
      }
    >
      {index === 0 ? (
        <Bars />
      ) : (
        <View className={["", "scan", "mic", "add"][index]}>
          {index === 3 ? "+" : ""}
        </View>
      )}
      <Text>{tools[index] || "添加工具"}</Text>
    </View>
  );
}
export function TaskRow({
  task,
  onDeleted,
}: {
  task: SpeechTask;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (busy || active(task)) return;
    setBusy(true);
    try {
      const { confirm } = await Taro.showModal({
        title: "删除任务？",
        content: "「" + task.title + "」的记录和生成音频将永久删除。",
        confirmText: "删除",
        confirmColor: "#bf3838",
      });
      if (!confirm) return;
      await deleteTask(task.id);
      stopDeleted(task.id);
      onDeleted();
      toast("已删除");
    } catch (e) {
      toast(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View className="row task">
      <View
        className="row grow"
        onClick={() =>
          active(task)
            ? toast("正在后台生成，完成后可播放")
            : openTask(task.id, task.status === "COMPLETED")
        }
      >
        <View className="paper-icon" />
        <Text className="truncate grow">{task.title}</Text>
        <Text className={"badge " + task.status}>
          {task.status === "COMPLETED" ? "播放" : label(task)}
        </Text>
      </View>
      {!active(task) && (
        <Text className="task-delete" onClick={remove}>
          {busy ? "处理中" : "删除"}
        </Text>
      )}
    </View>
  );
}
