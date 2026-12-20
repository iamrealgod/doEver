import Taro, { useDidHide, useDidShow } from "@tarojs/taro";
import { useEffect, useRef, useState } from "react";
import type { Recording, RecorderState } from "../types";
import { toast } from "../utils/speech";

// WeChat has one recorder for the whole app. Register its callbacks only once.
let recorder: Taro.RecorderManager | undefined;
let owner:
  | ((state: RecorderState, file?: Recording, error?: string) => void)
  | undefined;
function manager() {
  if (recorder) return recorder;
  const m = Taro.getRecorderManager();
  recorder = m;
  m.onStart(() => {
    if (owner) owner("recording");
    else m.stop();
  });
  m.onPause(() => owner?.("paused"));
  m.onResume(() => owner?.("recording"));
  m.onError(() => {
    owner?.("idle", undefined, "未能录音，请检查麦克风权限后重试");
    owner = undefined;
  });
  m.onStop(({ tempFilePath, duration, fileSize }) => {
    if (duration < 600) owner?.("idle", undefined, "录音太短，请重新录制");
    else
      owner?.("idle", {
        path: tempFilePath,
        name: "我的录音",
        size: fileSize,
        seconds: Math.round(duration / 1000),
      });
    owner = undefined;
  });
  return m;
}

export function useRecording(maxDuration = 300000, previewEnabled = true) {
  const [state, setState] = useState<RecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [file, setFile] = useState<Recording>();
  const [playing, setPlaying] = useState(false);
  const audio = useRef<Taro.InnerAudioContext | null>(null);
  const visible = useRef(true);
  const mine = useRef<typeof owner>(undefined);
  const elapsed = useRef(0);
  const started = useRef(0);
  function silence() {
    audio.current?.stop();
    setPlaying(false);
  }
  function stop() {
    if (!owner || owner !== mine.current) return;
    setState("stopping");
    manager().stop();
  }
  useDidHide(() => {
    visible.current = false;
    silence();
    if (state === "recording" || state === "paused") stop();
  });
  useDidShow(() => {
    visible.current = true;
  });
  useEffect(() => {
    const player = previewEnabled ? Taro.createInnerAudioContext() : null;
    audio.current = player;
    player?.onEnded(() => setPlaying(false));
    player?.onError(() => {
      setPlaying(false);
      toast("无法预览，可直接尝试转写");
    });
    return () => {
      visible.current = false;
      player?.destroy();
      if (owner && owner === mine.current) {
        owner = undefined;
        recorder?.stop();
      }
    };
  }, []);
  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(
      () =>
        setSeconds(
          Math.floor((elapsed.current + Date.now() - started.current) / 1000),
        ),
      250,
    );
    return () => clearInterval(timer);
  }, [state]);
  async function start() {
    if (owner || state !== "idle") return;
    setState("starting");
    try {
      await Taro.authorize({ scope: "scope.record" });
    } catch {
      setState("idle");
      const res = await Taro.showModal({
        title: "需要麦克风权限",
        content: "允许录音后即可将语音转成文字。",
        confirmText: "去设置",
      });
      if (res.confirm) void Taro.openSetting();
      return;
    }
    if (!visible.current) {
      setState("idle");
      return;
    }
    silence();
    Taro.getBackgroundAudioManager().pause();
    const m = manager();
    elapsed.current = 0;
    setSeconds(0);
    owner = mine.current = (next, clip, error) => {
      if (next === "recording") {
        started.current = Date.now();
        if (!visible.current) {
          m.stop();
          return;
        }
      }
      if (next === "paused") elapsed.current += Date.now() - started.current;
      if (clip) setFile(clip);
      if (error) toast(error);
      setState(next);
    };
    m.start({
      duration: maxDuration,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: "mp3",
    });
  }
  async function pick() {
    silence();
    try {
      const selected = await Taro.chooseMessageFile({
        count: 1,
        type: "file",
        extension: ["mp3", "wav", "m4a"],
      });
      const f = selected.tempFiles[0];
      if (!f) return;
      if (f.size > 8388608) return toast("请选择 8 MB 以内的音频");
      setFile({ name: f.name, path: f.path, size: f.size });
    } catch (e) {
      if (!String((e as { errMsg?: string }).errMsg).includes("cancel"))
        toast("未能导入音频，请重试");
    }
  }
  function preview() {
    if (!audio.current || !file) return;
    if (playing) return silence();
    Taro.getBackgroundAudioManager().pause();
    audio.current.src = file.path;
    audio.current.play();
    setPlaying(true);
  }
  return {
    state,
    seconds,
    file,
    playing,
    start,
    pick,
    stop,
    silence,
    preview,
    pause: () => (state === "paused" ? manager().resume() : manager().pause()),
    clear: () => {
      silence();
      setFile(undefined);
      setSeconds(0);
    },
  };
}
