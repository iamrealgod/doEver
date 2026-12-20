import { ToolTextarea } from "../../components/ToolField";
import Taro, { useDidShow } from "@tarojs/taro";
import { Button, View, Text } from "@tarojs/components";
import { useState, useEffect } from "react";
import { useRecording } from "../../hooks/useRecording";
import { request } from "../../utils/request";
import { cache } from "../../utils/cache";
import { clock, reader, toast } from "../../utils/speech";
import { code, onAccessChange } from "../../utils/access";
import type { VoiceNote } from "../../types";
import "./index.css";

const levels = [
  6, 12, 7, 22, 15, 32, 18, 40, 28, 56, 36, 20, 44, 72, 42, 60, 88, 42, 26, 52,
  32, 68, 46, 26, 38, 18, 32, 18, 12, 22, 8, 14, 6,
];
export default function Transcribe() {
  const r = useRecording();
  const [access, setAccess] = useState(!!code());
  useEffect(() => onAccessChange(() => setAccess(!!code())), []);
  useDidShow(() => setAccess(!!code()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState<string | null>(null);
  const [notes, setNotes] = useState<VoiceNote[]>(
    () => cache.get<VoiceNote[]>("voiceNotes") || [],
  );
  const active = r.state !== "idle";
  const recording = r.state === "recording";
  const value = text?.trim() || "";
  async function run() {
    if (!r.file || busy || active) return;
    r.silence();
    setError("");
    setBusy(true);
    try {
      const filePath = r.file.path;
      const audio = await new Promise<string>((resolve, reject) =>
        Taro.getFileSystemManager().readFile({
          filePath,
          encoding: "base64",
          success: (res) => resolve(String(res.data)),
          fail: () => reject(Error("录音已失效，请重新导入")),
        }),
      );
      const { data } = await request<string>({
        url: "/tts/transcribe",
        method: "POST",
        header: { "X-TTS-Code": code() },
        data: { audio },
        timeout: 150000,
        silent: true,
      });
      if (!data?.trim()) throw Error("未听清人声，请重新录制");
      setText(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function update(next: VoiceNote[]) {
    try {
      cache.set("voiceNotes", next);
      setNotes(next);
      return true;
    } catch {
      toast("本机存储空间不足，请复制文字");
      return false;
    }
  }
  function save() {
    if (!value) return;
    if (
      update(
        [
          { time: Date.now(), text: value },
          ...notes.filter((n) => n.text !== value),
        ].slice(0, 20),
      )
    )
      toast("已存到本机");
  }
  async function reset() {
    if (value && !notes.some((n) => n.text === value)) {
      const answer = await Taro.showModal({
        title: "放弃未保存的文字？",
        content: "可以先存到本机，稍后再查看。",
        confirmText: "放弃",
      });
      if (!answer.confirm) return;
    }
    r.clear();
    setText(null);
    setError("");
  }
  async function speak() {
    const previous = cache.get<string>("draft");
    if (
      previous &&
      previous !== value &&
      !(
        await Taro.showModal({
          title: "替换朗读草稿？",
          content: "朗读页已有未提交的内容。",
          confirmText: "替换",
        })
      ).confirm
    )
      return;
    cache.set("draft", value);
    void reader();
  }
  return (
    <View className="asr">
      {text === null && (
        <>
          <View className="studio">
            <View className="row">
              <Text className="asr-status">
                {busy
                  ? "正在转写"
                  : {
                      idle: r.file ? "待转写" : "准备录音",
                      recording: "正在录音",
                      paused: "已暂停",
                      starting: "准备中",
                      stopping: "正在整理",
                    }[r.state]}
              </Text>
              <Text>最长 05:00</Text>
            </View>
            <View className="timer">
              {r.file && !active && !r.file.seconds
                ? "音频文件"
                : clock(active ? r.seconds : r.file?.seconds || 0)}
            </View>
            <View
              className={
                "meter " + (recording || busy || r.playing ? "moving" : "")
              }
            >
              {levels.map((h, i) => (
                <View
                  key={i}
                  style={{
                    height: h + "rpx",
                    animationDelay: -(i % 9) * 0.13 + "s",
                  }}
                />
              ))}
            </View>
            {active ? (
              <View className="grid">
                <Button
                  disabled={!recording && r.state !== "paused"}
                  onClick={r.pause}
                >
                  {r.state === "paused" ? "继续" : "暂停"}
                </Button>
                <Button
                  className="finish"
                  disabled={!recording && r.state !== "paused"}
                  onClick={r.stop}
                >
                  结束录音
                </Button>
              </View>
            ) : r.file ? (
              <>
                <View className="truncate">
                  {r.file.name} · {Math.ceil(r.file.size / 1024)} KB
                </View>
                <View className="grid">
                  <Button disabled={busy} onClick={r.preview}>
                    {r.playing ? "停止回听" : "回听"}
                  </Button>
                  <Button disabled={busy} onClick={reset}>
                    重新选择
                  </Button>
                </View>
              </>
            ) : (
              <>
                <Button
                  className="record"
                  aria-label="开始录音"
                  onClick={r.start}
                >
                  <View className="mic" />
                </Button>
                <View>点击开始录音</View>
              </>
            )}
          </View>
          {!active && !r.file && (
            <Button className="import-audio" onClick={r.pick}>
              从微信聊天导入音频
            </Button>
          )}
          <View className="hint">
            支持 MP3、WAV、M4A，最大 8
            MB。点「转成文字」才会上传，百炼转写后本机后端删除临时音频。
          </View>
          {error && <View className="asr-error">{error}</View>}
          {r.file &&
            !active &&
            (access ? (
              <Button
                className="primary"
                loading={busy}
                disabled={busy}
                onClick={run}
              >
                {busy
                  ? "正在听写，请留在此页"
                  : error
                    ? "重新转写"
                    : "转成文字"}
              </Button>
            ) : (
              <Button
                className="primary"
                onClick={() => Taro.navigateTo({ url: "/pages/profile/index" })}
              >
                去填写个人访问码
              </Button>
            ))}
        </>
      )}
      {text !== null && (
        <>
          <View className="panel pad">
            <View className="row">
              <Text className="strong">转写稿</Text>
              <Text className="hint">{text.length} 字</Text>
            </View>
            <ToolTextarea
              className="transcript"
              maxlength={-1}
              value={text}
              onInput={(e) => setText(e.detail.value)}
              placeholder="输入文字进行校对"
            />
            <View className="row">
              {r.file && (
                <Button onClick={r.preview}>
                  {r.playing ? "停止" : "回听原音"}
                </Button>
              )}
              <Button
                disabled={!value}
                onClick={() => void Taro.setClipboardData({ data: value })}
              >
                复制
              </Button>
              <Button disabled={!value} onClick={save}>
                存到本机
              </Button>
            </View>
          </View>
          <Button
            className="primary"
            disabled={!value || value.length > 2000}
            onClick={speak}
          >
            {value.length > 2000
              ? "超过 2000 字，请分段朗读"
              : "去朗读 · 选择音色"}
          </Button>
          <Button onClick={reset}>开始下一段</Button>
        </>
      )}
      {!active && !r.file && text === null && (
        <>
          <View className="section">本机转写稿</View>
          <View className="panel pad">
            {!notes.length && (
              <View className="hint">
                转写后点「存到本机」，这里会保留最近 20 份文字，不保存录音。
              </View>
            )}
            {notes.map((n) => (
              <View className="row task" key={n.time}>
                <View className="grow truncate" onClick={() => setText(n.text)}>
                  <View className="truncate">{n.text}</View>
                  <View className="hint">
                    {new Date(n.time).toLocaleString()} · {n.text.length} 字
                  </View>
                </View>
                <Text
                  className="task-delete"
                  onClick={async () => {
                    if (
                      (
                        await Taro.showModal({
                          title: "删除这份转写稿？",
                          confirmText: "删除",
                        })
                      ).confirm
                    )
                      update(notes.filter((v) => v.time !== n.time));
                  }}
                >
                  删除
                </Text>
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}
