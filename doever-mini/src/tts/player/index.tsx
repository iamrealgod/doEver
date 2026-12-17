import Taro, { useDidHide, useRouter } from "@tarojs/taro";
import { Button, View, Text, Slider } from "@tarojs/components";
import { useEffect, useState } from "react";
import { Icon, Wave } from "../../components/Ui";
import ToolSelect from "../../components/ToolSelect";
import {
  active,
  clock,
  detail,
  label,
  toast,
  voiceName,
} from "../../utils/speech";
import { cache } from "../../utils/cache";
import { onAccessChange } from "../../utils/access";
import * as player from "../../utils/playback";
import type { SpeechTask } from "../../types";
import "./index.css";

const rates = [0.75, 1, 1.25, 1.5, 2].map((value) => ({
  value,
  label: (Number.isInteger(value) ? value.toFixed(1) : value) + "×",
}));
const durations = [0, 15, 30, 60].map((value) => ({
  value,
  label: value ? value + " 分钟" : "关闭定时",
}));

export default function Player() {
  const { id = "", play } = useRouter().params;
  const [task, setTask] = useState<SpeechTask>();
  const [state, setState] = useState(player.snapshot);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [original, setOriginal] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => player.subscribe(() => setState(player.snapshot())), []);
  useDidHide(player.sync);
  useEffect(() => {
    let stopped = false,
      timer: ReturnType<typeof setTimeout>;
    const unsubscribe = onAccessChange((message) => {
      stopped = true;
      clearTimeout(timer);
      setTask(undefined);
      setError(message || "个人访问码已变更，请重新加载");
    });
    async function poll() {
      try {
        const next = await detail(id);
        if (stopped) return;
        setTask(next);
        setError("");
        if (active(next)) timer = setTimeout(poll, 2000);
        else if (play === "1" && next.audioUrl) player.play(next);
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      }
    }
    void poll();
    return () => {
      unsubscribe();
      stopped = true;
      clearTimeout(timer);
      player.sync();
    };
  }, [id, play, retry]);
  if (error)
    return (
      <View className="empty">
        {error}
        <Button onClick={() => setRetry(retry + 1)}>重新加载</Button>
      </View>
    );
  if (!task) return <View className="empty">正在加载…</View>;
  const t = task;
  function edit() {
    cache.set("draft", t.text);
    cache.set("voice", t.voiceId);
    void Taro.redirectTo({ url: "/tts/reader/index" });
  }
  if (!t.audioUrl)
    return (
      <View className="panel pad">
        <View className="heading">{t.title}</View>
        <Wave ratio={t.progress / 100} />
        <View className="section">{t.error || label(t)}</View>
        {t.error ? (
          <Button className="primary" onClick={edit}>
            编辑并重试
          </Button>
        ) : (
          <View className="note">
            完成后会自动播放。离开后可在「我的」查看历史任务。
          </View>
        )}
        <Button onClick={() => Taro.redirectTo({ url: "/tts/history/index" })}>
          查看历史任务
        </Button>
      </View>
    );
  const current = state.id === id;
  const position = current ? state.position : t.position;
  const playing = current && state.playing;
  const bookmarked = current ? state.bookmarked : t.bookmarked;
  const index = Math.max(
    0,
    t.chapters.filter((c) => c.start <= position).length - 1,
  );
  function seek(value: number) {
    player.play(t, Math.max(0, Math.min(t.duration - 0.1, value)));
  }
  async function save() {
    if (!t.audioUrl || saving) return;
    setSaving(true);
    try {
      const download = await Taro.downloadFile({
        url: API_BASE_URL + t.audioUrl,
      });
      if (download.statusCode !== 200) throw Error("音频不可用，请刷新后重试");
      const fs = Taro.getFileSystemManager();
      const path = Taro.env.USER_DATA_PATH + "/" + t.id + ".mp3";
      fs.copyFileSync(download.tempFilePath, path);
      if (Taro.canIUse("shareFileMessage"))
        await Taro.shareFileMessage({
          filePath: path,
          fileName: t.title.replace(/[\\/:*?"<>|]/g, "_") + ".mp3",
        });
      else toast("已保存到小程序本机目录");
    } catch (e) {
      if (!String((e as { errMsg?: string }).errMsg).includes("cancel"))
        toast("无法保存，请检查存储空间和网络");
    } finally {
      setSaving(false);
    }
  }
  return (
    <View className="player">
      <View className="heading">{t.title}</View>
      <View className="note">
        {voiceName(t.voiceId)} · {t.chapters.length} 个章节{" "}
        {t.fallback ? " · 已使用默认语气" : ""}
      </View>
      <View className="timeline">
        <Wave
          peaks={t.waveform}
          ratio={Math.min(1, position / (t.duration || 1))}
        />
        <Slider
          min={0}
          max={Math.max(1, Math.ceil(t.duration * 10))}
          value={Math.round(position * 10)}
          onChange={(e) => seek(e.detail.value / 10)}
        />
      </View>
      <View className="row hint">
        <Text>{clock(position)}</Text>
        <Text>{clock(t.duration)}</Text>
      </View>
      <View className="row controls">
        <ToolSelect
          className="speed"
          label="播放倍速"
          options={rates}
          value={state.rate}
          onChange={player.changeRate}
        />
        <View className="jump rewind" onClick={() => seek(position - 15)}>
          <Text>15</Text>
        </View>
        <View
          ariaLabel={playing ? "暂停" : "播放"}
          className="circle"
          onClick={() => (playing ? player.pause() : player.play(t))}
        >
          {playing ? <View className="pause" /> : <View className="triangle" />}
        </View>
        <View className="jump forward" onClick={() => seek(position + 15)}>
          <Text>15</Text>
        </View>
        <View
          className={"hit " + (bookmarked ? "saved" : "")}
          onClick={async () => {
            try {
              await player.mark(t, position, !bookmarked);
              setTask({ ...t, bookmarked: !bookmarked });
              toast(bookmarked ? "已取消收藏" : "已收藏");
            } catch (e) {
              toast(e);
            }
          }}
        >
          <Icon name="bookmark" />
        </View>
      </View>
      <View className="switches">
        <View
          className={original ? "" : "selected"}
          onClick={() => setOriginal(false)}
        >
          章节
        </View>
        <View
          className={original ? "selected" : ""}
          onClick={() => setOriginal(true)}
        >
          {t.sourceUrl ? "讲稿" : "原文"}
        </View>
      </View>
      <View className="panel">
        {original ? (
          <Text className="original" selectable>
            {t.text}
          </Text>
        ) : (
          t.chapters.map((c, i) => (
            <View
              key={i}
              className={"row chapter " + (i === index ? "now" : "")}
              onClick={() => seek(c.start)}
            >
              <Text>{String(i + 1).padStart(2, "0")}</Text>
              <Text className="grow truncate">{c.title}</Text>
              <Text className="hint">{clock(c.start)}</Text>
            </View>
          ))
        )}
      </View>
      <View className="link empty" onClick={edit}>
        {t.sourceUrl ? "编辑讲稿并重新生成" : "编辑原文并重新生成"}
      </View>
      <View className="dock row">
        <ToolSelect
          className="sleep"
          label="定时关闭"
          options={durations}
          value={state.sleepMinutes}
          onChange={player.setSleep}
        >
          <Icon name="clock" />
          {state.deadline
            ? new Date(state.deadline).toTimeString().slice(0, 5) + " 关闭"
            : "定时关闭"}
        </ToolSelect>
        <View className="inline" onClick={save}>
          <Icon name="download" />
          {saving ? "正在保存…" : "保存音频"}
        </View>
      </View>
    </View>
  );
}
