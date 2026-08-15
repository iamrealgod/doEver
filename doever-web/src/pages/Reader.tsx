import { TaskHistory } from "@/components/TaskHistory";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { API_URL } from "@/constants";
import { useReader } from "@/hooks/useReader";
import "./reader.css";

export default function Reader() {
  const r = useReader();
  const player = useRef<HTMLAudioElement>(null);
  const [sample, setSample] = useState("");
  const [mediaError, setMediaError] = useState("");
  const audio = r.task?.audioUrl;
  function play(path: string) {
    const el = player.current;
    if (!el) return;
    setMediaError("");
    if (el.getAttribute("src") !== API_URL + path) el.src = API_URL + path;
    void el.play().catch((e) => {
      if (e.name !== "AbortError")
        setMediaError("无法播放，请检查音色是否安装或音频是否过期");
    });
  }
  return (
    <section className="reader">
      <h1>{r.web ? "网页" : "文字"}转语音</h1>
      <div className="source-mode">
        {["文字", "网页链接"].map((label, i) => (
          <button
            key={label}
            disabled={r.busy}
            aria-pressed={r.web === (i === 1)}
            onClick={() => r.setWeb(i === 1)}
          >
            {label}
          </button>
        ))}
      </div>
      {r.web ? (
        <>
          <label htmlFor="url">公开文章链接</label>
          <input
            id="url"
            type="url"
            value={r.url}
            maxLength={2048}
            placeholder="https://…"
            disabled={r.busy}
            onChange={(e) => r.setUrl(e.target.value)}
          />
          <p>
            DeepSeek
            将公开静态文章整理为中文讲稿并直接合成。链接和讲稿会保存在历史记录中。
          </p>
        </>
      ) : (
        <>
          {!!r.voices.length && (
            <label>
              {r.recognizing
                ? "正在识别，请稍候…"
                : "百炼识别音频或图片（MP3 / WAV / M4A ≤ 5 分钟、8 MB，JPG / PNG ≤ 3 MB）"}
              <input
                type="file"
                accept="image/jpeg,image/png,.mp3,.wav,.m4a"
                disabled={r.busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (
                    file &&
                    (!r.text ||
                      window.confirm("识别成功后将替换当前原文，继续吗？"))
                  )
                    void r.recognize(file);
                }}
              />
            </label>
          )}
          <label htmlFor="source">朗读原文</label>
          <small>
            {r.text.length} / 2000{" "}
            {r.text.length > 2000 && "超出朗读上限，请复制后分段朗读"}
          </small>
          <textarea
            id="source"
            placeholder="粘贴一道题目和解析，或输入一段想听的文字…"
            maxLength={Math.max(2000, r.text.length)}
            value={r.text}
            disabled={r.busy}
            onChange={(e) => r.setText(e.target.value)}
          />
        </>
      )}
      {!r.voices.length ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void r.submit();
          }}
        >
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
          <button className="generate" disabled={!r.code || r.busy}>
            加载音色
          </button>
        </form>
      ) : (
        <>
          <div className="row">
            <h2>选择音色</h2>
            <button
              className="plain"
              disabled={r.busy && !r.retry}
              onClick={() => {
                r.reset();
                setSample("");
                setMediaError("");
              }}
            >
              更换访问码
            </button>
          </div>
          <div className="choices">
            {r.voices.map((v) => (
              <div className="row choice" key={v.id}>
                <label>
                  <input
                    type="radio"
                    name="voice"
                    checked={r.voice === v.id}
                    disabled={r.busy}
                    onChange={() => r.setVoice(v.id)}
                  />{" "}
                  {v.name}
                </label>
                <button
                  className="plain"
                  onClick={() => {
                    flushSync(() => setSample(v.name));
                    play(v.previewUrl);
                  }}
                >
                  ▶ 试听
                </button>
              </div>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={r.semantic}
              disabled={r.busy}
              onChange={(e) => r.setSemantic(e.target.checked)}
            />{" "}
            AI 语义朗读
          </label>
          <p>
            {r.web
              ? r.semantic
                ? "DeepSeek 分析讲稿，百炼合成语音。"
                : "使用默认语气朗读讲稿。"
              : r.semantic
                ? "DeepSeek 分析原文，百炼合成语音。"
                : "原文发送至百炼合成，不进行语义分析。"}
          </p>
          <button
            className="generate"
            disabled={
              !r.source.trim() || r.busy || (!r.web && r.text.length > 2000)
            }
            onClick={() => {
              player.current?.pause();
              setSample("");
              setMediaError("");
              void r.submit();
            }}
          >
            {r.recognizing
              ? "识别中…"
              : r.busy
                ? "生成中…"
                : audio
                  ? "重新生成"
                  : "生成语音"}
          </button>
          <div aria-live="polite">
            {r.status} {r.task?.fallback && "语义分析不可用，已改用默认语气"}
          </div>
          {r.task?.sourceUrl && r.task.text && (
            <details>
              <summary>{r.task.title} · 查看讲稿</summary>
              <p>{r.task.text}</p>
            </details>
          )}
          {sample && <div>试听 · {sample}</div>}
          {sample && audio && (
            <button
              onClick={() => {
                flushSync(() => setSample(""));
                play(audio);
              }}
            >
              播放生成结果
            </button>
          )}
          <audio
            ref={player}
            controls
            hidden={!sample && !audio}
            src={!sample && audio ? API_URL + audio : undefined}
            onError={() => setMediaError("音频加载失败，请检查音色或重新生成")}
          />
          <TaskHistory code={r.code} current={r.task} onDeleted={r.deleted} />
        </>
      )}
      {(r.error || mediaError) && <p role="alert">{r.error || mediaError}</p>}
      {r.retry && <button onClick={r.retry}>重新查询</button>}
    </section>
  );
}
