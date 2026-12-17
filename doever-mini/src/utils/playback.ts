import Taro from "@tarojs/taro";
import { speech, toast, voiceName } from "./speech";
import { code, onAccessChange } from "./access";
import type { SpeechTask } from "../types";

let audio: Taro.BackgroundAudioManager | undefined;
let task: SpeechTask | undefined;
let position = 0,
  playing = false,
  rate = 1,
  deadline = 0,
  sleepMinutes = 0,
  lastSync = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
onAccessChange(() => {
  if (task) stopDeleted(task.id);
});
function notify() {
  listeners.forEach((fn) => fn());
}
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function stopDeleted(id: string) {
  if (task?.id !== id) return;
  task = undefined;
  playing = false;
  position = 0;
  setSleep(0);
  audio?.stop();
}
export function snapshot() {
  return {
    id: task?.id,
    position,
    playing,
    rate,
    deadline,
    sleepMinutes,
    bookmarked: task?.bookmarked,
  };
}
let pending = Promise.resolve();
function save() {
  if (!task) return;
  const id = task.id,
    access = code(),
    data = { position, bookmarked: task.bookmarked };
  lastSync = Date.now();
  pending = pending
    .then(() => {
      if (access && access === code())
        return speech<void>("tasks/" + id + "/playback", data, access);
    })
    .catch(() => toast("进度同步失败"));
}
export function setSleep(minutes: number) {
  clearTimeout(timer);
  sleepMinutes = minutes;
  deadline = minutes ? Date.now() + minutes * 60000 : 0;
  if (minutes)
    timer = setTimeout(() => {
      audio?.pause();
      setSleep(0);
    }, minutes * 60000);
  notify();
}
function manager() {
  if (audio) return audio;
  const a = Taro.getBackgroundAudioManager();
  audio = a;
  a.onPlay(() => {
    playing = true;
    notify();
  });
  a.onPause(() => {
    playing = false;
    save();
    notify();
  });
  a.onStop(() => {
    playing = false;
    save();
    task = undefined;
    notify();
  });
  a.onEnded(() => {
    playing = false;
    position = task?.duration || 0;
    save();
    notify();
  });
  a.onError(() => {
    playing = false;
    task = undefined;
    notify();
    toast("播放失败，请刷新后重试");
  });
  a.onTimeUpdate(() => {
    if (!task) return;
    position = Math.min(a.currentTime || 0, task.duration);
    if (deadline && Date.now() >= deadline) {
      a.pause();
      setSleep(0);
    }
    if (Date.now() - lastSync > 5000) save();
    notify();
  });
  return a;
}
export function play(t: SpeechTask, at?: number) {
  if (!t.audioUrl) return;
  const a = manager();
  if (task?.id === t.id && a.src) {
    if (at !== undefined) {
      position = at;
      a.seek(at);
      notify();
    } else if (position >= t.duration - 0.3) a.seek(0);
    if (a.paused || !playing) a.play();
    return;
  }
  if (task) save();
  task = { ...t };
  position = at ?? (t.position >= t.duration - 1 ? 0 : t.position);
  a.title = t.title;
  a.singer = voiceName(t.voiceId);
  a.startTime = position;
  a.playbackRate = rate;
  a.src = API_BASE_URL + t.audioUrl;
  notify();
}
export function pause() {
  audio?.pause();
}
export function changeRate(next: number) {
  rate = next;
  if (audio) audio.playbackRate = next;
  notify();
}
export function sync() {
  if (task) save();
}
export async function mark(
  t: SpeechTask,
  position: number,
  bookmarked: boolean,
) {
  if (task?.id === t.id) {
    task.bookmarked = bookmarked;
    notify();
    save();
    return;
  }
  await speech("tasks/" + t.id + "/playback", { position, bookmarked });
}
