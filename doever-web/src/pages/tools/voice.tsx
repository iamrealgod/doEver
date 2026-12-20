import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AudioLines,
  Cloud,
  Download,
  FileText,
  Globe,
  Headphones,
  KeyRound,
  MonitorSpeaker,
  Play,
  Redo2,
  RefreshCw,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import { TaskHistory } from "@/components/TaskHistory";
import { API_URL } from "@/constants";
import { useLocalSpeech } from "@/hooks/useLocalSpeech";
import { useReader } from "@/hooks/useReader";
import { download } from "@/utils/output";
import { readSpeechAudio } from "@/utils/request";
import { speechBalance } from "@/utils/voice";
import "./voice.css";

const demo =
  "风吹过山谷，带来松针的清香。沿着小路再走一会儿，就能看到海。\n今天，给自己留一点听风的时间。";

export default function Voice({ initialText }: { initialText?: string }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [cloud, setCloud] = useState(
    initialText === undefined && state?.cloud === true,
  );
  const [backup, remember] = useState("");
  const r = useReader(initialText ?? demo, cloud);
  const tooLong = r.text.length > 2000;
  const local = useLocalSpeech(tooLong ? "" : r.text);
  const web = cloud && r.web;
  const file = useRef<HTMLInputElement>(null);
  const changeText = (text: string) => {
    local.stop();
    r.setText(text);
  };
  useEffect(() => {
    if (initialText === undefined && state?.cloud)
      void navigate("/voice/", { replace: true, state: null });
  }, [navigate, state, initialText]);

  return (
    <div className="voice-workspace">
      <div className="voice-modes" role="group" aria-label="生成方式">
        <button
          aria-pressed={!cloud}
          disabled={r.recognizing}
          onClick={() => setCloud(false)}
        >
          <MonitorSpeaker />
          本地生成<span>免访问码</span>
        </button>
        <button
          aria-pressed={cloud}
          onClick={() => {
            local.stop();
            setCloud(true);
          }}
        >
          <Cloud />
          云端生成<span>千问 · MP3</span>
        </button>
      </div>
      <div className="voice-desk">
        <section className="voice-paper">
          <header className="line">
            <label htmlFor="voice-source">
              {web ? "公开文章链接" : "朗读稿"}
            </label>
            {cloud && r.connected && (
              <div className="actions">
                {!web && (
                  <>
                    <input
                      hidden
                      ref={file}
                      type="file"
                      accept="image/jpeg,image/png,.mp3,.wav,.m4a"
                      onChange={(e) => {
                        const source = e.target.files?.[0];
                        e.target.value = "";
                        if (
                          source &&
                          window.confirm(
                            "将文件发给服务端识别，成功后替换当前稿件。继续吗？",
                          )
                        )
                          void r.recognize(source);
                      }}
                    />
                    <button
                      className="plain"
                      disabled={r.busy}
                      onClick={() => file.current?.click()}
                    >
                      <Upload />
                      {r.recognizing ? "识别中…" : "图片 / 音频"}
                    </button>
                  </>
                )}
                <button
                  className="plain"
                  disabled={r.busy}
                  onClick={() => r.setWeb(!web)}
                >
                  {web ? (
                    <>
                      <FileText />
                      文字
                    </>
                  ) : (
                    <>
                      <Globe />
                      网页
                    </>
                  )}
                </button>
              </div>
            )}
          </header>
          {web ? (
            <>
              <input
                key="url"
                type="url"
                id="voice-source"
                value={r.url}
                maxLength={2048}
                placeholder="https://…"
                disabled={r.busy}
                onChange={(e) => r.setUrl(e.target.value)}
              />
              <p>
                服务端会将公开静态网页整理为讲稿。链接和讲稿会保存在生成记录中。
              </p>
            </>
          ) : (
            <>
              <textarea
                className="field-plain field-paper"
                key="text"
                id="voice-source"
                value={r.text}
                rows={6}
                placeholder="在这里输入或粘贴朗读稿…"
                aria-invalid={tooLong}
                aria-describedby="voice-count"
                disabled={r.recognizing}
                onChange={(e) => changeText(e.target.value)}
              />
              {cloud && r.connected && (
                <p>JPG / PNG ≤ 3 MB，MP3 / WAV / M4A ≤ 8 MB、5 分钟</p>
              )}
              <footer className="line">
                <small id="voice-count">{r.text.length} / 2000</small>
                <button
                  className="plain"
                  disabled={r.recognizing}
                  onClick={() => {
                    if (r.text) remember(r.text);
                    changeText(r.text ? "" : backup || demo);
                  }}
                >
                  {r.text ? (
                    <>
                      <Trash2 />
                      清空
                    </>
                  ) : backup ? (
                    <>
                      <Redo2 />
                      撤销清空
                    </>
                  ) : (
                    <>
                      <FileText />
                      填入示例
                    </>
                  )}
                </button>
              </footer>
              {tooLong && <p role="alert">超过 2000 字，请分段处理。</p>}
            </>
          )}
          {cloud && r.connected && (
            <details className="voice-terms">
              <summary>自定义读音 · {Object.keys(r.terms).length} / 40</summary>
              <label>
                每行一组原词和读音
                <textarea
                  rows={3}
                  value={r.termText}
                  placeholder={"重庆=虫庆\n银行=银航"}
                  disabled={r.busy}
                  onChange={(e) => r.setTermText(e.target.value)}
                />
              </label>
              {r.termsError && <p role="alert">{r.termsError}</p>}
            </details>
          )}
        </section>
        {cloud ? (
          <CloudControls reader={r} />
        ) : (
          <LocalControls local={local} tooLong={tooLong} />
        )}
      </div>
      {cloud && r.connected && (
        <TaskHistory
          code={r.code}
          current={r.task}
          onDeleted={r.deleted}
          disabled={r.busy}
          onOpen={(task) => {
            r.setTask(task);
            document
              .getElementById("voice-result")
              ?.scrollIntoView({ block: "center" });
          }}
        />
      )}
      {!cloud && !tooLong && !!local.lines.length && (
        <section className="voice-cues">
          <h2>逐句试听</h2>
          <div>
            {local.lines.map((line, i) => (
              <button
                key={i}
                disabled={!local.available}
                aria-pressed={i === local.active}
                onClick={() => local.play(i)}
              >
                <small>{String(i + 1).padStart(2, "0")}</small>
                {local.active === i ? <AudioLines /> : <Play />}
                {line}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Meter({ live }: { live: boolean }) {
  return (
    <div className="voice-meter" data-live={live} aria-hidden>
      {Array.from({ length: 72 }, (_, i) => (
        <i
          key={i}
          style={{
            height:
              8 + 88 * Math.abs(Math.sin(i * 0.27) * Math.cos(i * 0.69)) + "%",
            animationDelay: -i * 0.13 + "s",
          }}
        />
      ))}
    </div>
  );
}

function LocalControls({
  local,
  tooLong,
}: {
  local: ReturnType<typeof useLocalSpeech>;
  tooLong: boolean;
}) {
  const playing = local.active >= 0;
  return (
    <section className="voice-console">
      <div className="line">
        <strong>中文音色</strong>
        <small>
          {playing ? local.active + 1 + " / " : ""}
          {local.lines.length} 句
        </small>
      </div>
      <ToolSelect
        label="系统中文音色"
        value={local.selected}
        disabled={!local.available}
        options={local.options}
        onChange={local.select}
        searchPlaceholder="搜索中文音色"
      />
      <Meter live={playing} />
      <div className="voice-rate">
        <label htmlFor="voice-rate">语速</label>
        <input
          id="voice-rate"
          type="range"
          min=".5"
          max="2"
          step=".1"
          value={local.speed}
          onChange={(e) => local.changeSpeed(+e.target.value)}
        />
        <output htmlFor="voice-rate">{local.speed.toFixed(1)} ×</output>
      </div>
      <button
        className="voice-primary"
        disabled={
          !playing && (!local.available || !local.lines.length || tooLong)
        }
        onClick={() => (playing ? local.stop() : local.play(0))}
      >
        {playing ? (
          <>
            <Square fill="currentColor" />
            停止朗读
          </>
        ) : (
          <>
            <Play fill="currentColor" />
            开始朗读
          </>
        )}
      </button>
      <p role="status">
        {local.error ||
          (local.online
            ? "所选系统音色需要联网，稿件可能发送给语音服务商。"
            : "使用本机音色，稿件留在设备上。")}
      </p>
    </section>
  );
}

function CloudControls({
  reader: r,
}: {
  reader: ReturnType<typeof useReader>;
}) {
  const preview = useRef<HTMLAudioElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const [previewing, setPreviewing] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [saving, setSaving] = useState(false);
  const balance = r.quota && speechBalance(r.quota);
  const voice = r.voices.find((v) => v.id === r.voice);
  const audio = r.task?.audioUrl;
  useEffect(() => {
    const audition = preview.current;
    const result = player.current;
    return () => {
      audition?.pause();
      result?.pause();
    };
  }, [audio, r.connected]);
  function stop() {
    preview.current?.pause();
    player.current?.pause();
    setPreviewing(false);
    setMediaError("");
  }
  async function sample() {
    stop();
    const el = preview.current;
    if (previewing || !el || !voice) return;
    el.src = API_URL + voice.previewUrl;
    setPreviewing(true);
    try {
      await el.play();
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      setMediaError("试听失败，请重试。");
      setPreviewing(false);
    }
  }
  async function save() {
    if (!audio || saving) return;
    setSaving(true);
    setMediaError("");
    try {
      download(
        await readSpeechAudio(audio),
        (r.task?.title || "DoEver") + ".mp3",
      );
    } catch {
      setMediaError("下载失败，请从生成记录重新打开。");
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="voice-console">
      {!r.connected ? (
        <form
          aria-busy={r.busy}
          onSubmit={(e) => {
            e.preventDefault();
            void r.submit();
          }}
        >
          <div className="line">
            <strong>千问语音合成</strong>
            <KeyRound />
          </div>
          <Meter live={r.busy} />
          {!r.signedIn && (
            <label>
              个人访问码
              <input
                type="password"
                autoComplete="off"
                value={r.code}
                disabled={r.busy}
                onChange={(e) => r.setCode(e.target.value)}
              />
            </label>
          )}
          <button className="voice-primary" disabled={!r.code.trim() || r.busy}>
            <Headphones />
            {r.busy ? "验证中…" : r.signedIn ? "重新连接" : "验证并选择角色"}
          </button>
          {r.signedIn && !r.busy && (
            <button type="button" onClick={r.reset}>
              退出个人码
            </button>
          )}
          <p>
            与创作助手、记账本共用个人码。生成时稿件将发送至百炼，并保存在生成记录中。
          </p>
        </form>
      ) : (
        <>
          <div className="line">
            <strong>千问声音角色</strong>
            <button
              className="plain"
              disabled={r.busy && !r.retry}
              onClick={() => {
                stop();
                r.reset();
              }}
            >
              <KeyRound />
              退出个人码
            </button>
          </div>
          <div className="voice-cast">
            <ToolSelect
              label="千问声音角色"
              value={r.voice}
              disabled={r.busy}
              options={r.voices.map((v) => ({
                value: v.id,
                label: v.name,
                description: v.description,
              }))}
              onChange={(value) => {
                stop();
                r.setVoice(value);
              }}
            />
            <button onClick={() => void sample()} disabled={r.busy}>
              {previewing ? (
                <>
                  <Square />
                  停止
                </>
              ) : (
                <>
                  <Volume2 />
                  试听
                </>
              )}
            </button>
            <audio ref={preview} onEnded={() => setPreviewing(false)} />
          </div>
          <p>{voice?.description}</p>
          <div className="line voice-quota">
            {r.quota && balance ? (
              <div>
                <b>
                  剩余 {balance.uses} 次 · {balance.time}
                </b>
                <p>
                  共 {r.quota.maxUses} 次 / {r.quota.maxMinutes} 分钟，单次最多{" "}
                  {r.quota.maxMinutesPerTask} 分钟
                </p>
              </div>
            ) : (
              <p>尚未获取到额度，请刷新或更换访问码。</p>
            )}
            <button
              className="plain"
              disabled={r.busy}
              onClick={r.refreshQuota}
              aria-label="刷新额度"
              title="刷新额度"
            >
              <RefreshCw />
            </button>
          </div>
          <button
            className="voice-primary"
            aria-busy={r.busy}
            disabled={
              !balance ||
              balance.exhausted ||
              !!r.termsError ||
              !r.source.trim() ||
              r.busy ||
              (!r.web && r.text.length > 2000)
            }
            onClick={() => {
              stop();
              void r.submit();
            }}
          >
            <AudioLines />
            {r.recognizing
              ? "识别中…"
              : r.busy
                ? "生成中…"
                : balance?.exhausted
                  ? "额度已用完"
                  : "生成 MP3"}
          </button>
          <p>
            {balance?.exhausted
              ? "可从下方生成记录复听或下载 MP3。"
              : r.termsError ||
                "稿件和自定义读音将发送至百炼，原稿会保存在生成记录中。"}
          </p>
          <div id="voice-result" aria-live="polite">
            {audio && r.task ? (
              <>
                <div className="line">
                  <b>{r.task.title}</b>
                  <button
                    className="plain"
                    disabled={saving}
                    onClick={() => void save()}
                  >
                    <Download />
                    {saving ? "下载中…" : "下载 MP3"}
                  </button>
                </div>
                <audio
                  controls
                  ref={player}
                  src={API_URL + audio}
                  onPlay={() => {
                    preview.current?.pause();
                    setPreviewing(false);
                    setMediaError("");
                  }}
                  onError={() =>
                    setMediaError("无法播放，请从生成记录重新打开。")
                  }
                />
                <details>
                  <summary>查看原稿 · 分段播放</summary>
                  <div>
                    {r.task.chapters.length ? (
                      r.task.chapters.map((chapter, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            const el = player.current;
                            if (!el) return;
                            el.currentTime = chapter.start;
                            void el
                              .play()
                              .catch(() =>
                                setMediaError(
                                  "无法播放，请从生成记录重新打开。",
                                ),
                              );
                          }}
                        >
                          <Play />
                          {chapter.text}
                        </button>
                      ))
                    ) : (
                      <p>{r.task.text}</p>
                    )}
                  </div>
                </details>
              </>
            ) : (
              r.task && (
                <p role={r.task.status === "FAILED" ? "alert" : "status"}>
                  {r.status}
                </p>
              )
            )}
          </div>
        </>
      )}
      {(r.error || mediaError) && <p role="alert">{r.error || mediaError}</p>}
      {r.retry && <button onClick={r.retry}>重新查询</button>}
    </section>
  );
}
