import Taro from "@tarojs/taro";
import { request } from "./request";
import { cache } from "./cache";
import type { SpeechTask } from "../types";

export const code = () => cache.get<string>("access") || "";
export async function speech<T>(
  path: string,
  data?: Record<string, unknown>,
  access = code(),
) {
  const res = await request<T>({
    url: "/tts/" + path,
    method: data ? "POST" : "GET",
    data,
    header: { "X-TTS-Code": access },
    silent: true,
  });
  return res.data as T;
}
export const deleteTask = (id: string) =>
  request<void>({
    url: "/tts/tasks/" + encodeURIComponent(id),
    method: "DELETE",
    header: { "X-TTS-Code": code() },
    silent: true,
  });
export const history = (offset = 0) =>
  speech<SpeechTask[]>("tasks?offset=" + offset);
export const detail = (id: string) =>
  speech<SpeechTask>("tasks/" + encodeURIComponent(id));
export const active = (t: SpeechTask) =>
  t.status !== "COMPLETED" && t.status !== "FAILED";
export const label = (t: SpeechTask) =>
  ({
    FETCHING: "读取网页中",
    READING: "分析文章中",
    WRITING: "生成讲稿中",
    PENDING: "排队中",
    ANALYZING: "分析中",
    SYNTHESIZING: "生成中 " + t.progress + "%",
    FAILED: "失败",
    COMPLETED: "已完成",
  })[t.status];
export function clock(time: number) {
  const s = Math.max(0, Math.floor(time || 0));
  return [Math.floor(s / 60), s % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function toast(e: unknown) {
  void Taro.showToast({
    title: e instanceof Error ? e.message : String(e),
    icon: "none",
  });
}
export function openTask(id: string, play = false) {
  void Taro.navigateTo({
    url:
      "/tts/player/index?id=" +
      encodeURIComponent(id) +
      (play ? "&play=1" : ""),
  });
}
export const reader = () => Taro.navigateTo({ url: "/tts/reader/index" });
export const allTasks = () => Taro.navigateTo({ url: "/tts/history/index" });
const legacyVoices: Record<string, string> = {
  male_calm: "沉稳男声",
  female_clear: "知性女声",
  male_young: "青年男声",
  female_soft: "温柔女声",
};
export function voiceName(id: string) {
  return (
    cache.get<Record<string, string>>("voiceNames")?.[id] ||
    legacyVoices[id] ||
    "千问"
  );
}
