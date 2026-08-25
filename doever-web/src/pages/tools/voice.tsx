import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import ToolSelect from "@/components/ToolSelect";
import "./voice.css";
const demo =
  "风吹过山谷，带来松针的清香。沿着小路再走一会儿，就能看到海。\n今天，给自己留一点听风的时间。";
export default function Voice() {
  const synth = window.speechSynthesis;
  const [text, edit] = useState(demo),
    [voices, load] = useState<SpeechSynthesisVoice[]>([]),
    [voice, choose] = useState(""),
    [speed, rate] = useState(1),
    [active, set] = useState(-1),
    [error, warn] = useState("");
  const run = useRef(0);
  const [backup, remember] = useState("");
  const lines =
    text
      .match(/[^。！？!?；\n]+[。！？!?；\n]*[”’」』]*/gu)
      ?.flatMap((x) => x.trim().match(/.{1,160}/gu) ?? []) || [];
  useEffect(() => {
    if (!synth) return;
    function refresh() {
      load(synth.getVoices());
    }
    refresh();
    synth.addEventListener("voiceschanged", refresh);
    const id = run;
    return () => {
      id.current++;
      synth.cancel();
      synth.removeEventListener("voiceschanged", refresh);
    };
  }, [synth]);
  function stop() {
    run.current++;
    synth?.cancel();
    set(-1);
  }
  function play(start: number) {
    stop();
    warn("");
    const token = run.current;
    function speak(i: number) {
      if (token !== run.current) return;
      if (i === lines.length) return set(-1);
      try {
        const u = new SpeechSynthesisUtterance(lines[i]);
        u.voice = voices.find((v) => v.voiceURI === voice) ?? null;
        u.lang = u.voice?.lang ?? "zh-CN";
        u.rate = speed;
        u.onend = () => speak(i + 1);
        u.onerror = () => {
          if (token === run.current) {
            stop();
            warn("无法朗读，请更换系统音色或使用云端合成。");
          }
        };
        set(i);
        synth.speak(u);
      } catch {
        stop();
        warn("当前设备无法朗读，请使用云端合成。");
      }
    }
    speak(start);
  }
  return (
    <div className="split">
      <div className="stack">
        <label>
          朗读稿
          <textarea
            className="voice-editor"
            rows={6}
            maxLength={2000}
            value={text}
            onChange={(e) => {
              stop();
              edit(e.target.value);
            }}
          />
        </label>
        <div className="line">
          <p>{text.length} / 2000</p>
          <button
            onClick={() => {
              stop();
              if (text) {
                remember(text);
                edit("");
              } else edit(backup || demo);
            }}
          >
            {text
              ? "清空"
              : backup && backup !== demo
                ? "撤销清空"
                : "填入示例"}
          </button>
        </div>
        <div className="voice-picker">
          <strong>浏览器音色</strong>
          <ToolSelect
            label="浏览器音色"
            searchPlaceholder="搜索音色或语言"
            value={voices.some((v) => v.voiceURI === voice) ? voice : ""}
            disabled={!synth}
            options={[
              { value: "", label: "默认", description: "中文" },
              ...voices.map((v) => ({
                value: v.voiceURI,
                label: v.name,
                description: v.lang,
              })),
            ]}
            onChange={(uri) => {
              stop();
              choose(uri);
            }}
          />
        </div>
        <label>
          语速 {speed.toFixed(1)} ×
          <input
            type="range"
            min=".5"
            max="2"
            step=".1"
            value={speed}
            onChange={(e) => {
              stop();
              rate(+e.target.value);
            }}
          />
        </label>
      </div>
      <div className="stack">
        <div className="soundstage">
          <small>
            LISTEN / {active < 0 ? "READY" : active + 1 + " · " + lines.length}
          </small>
          <div
            className={active < 0 ? "spectrum" : "spectrum live"}
            aria-hidden
          >
            {Array.from({ length: 64 }, (_, i) => (
              <div
                key={i}
                style={{
                  height:
                    8 +
                    88 * Math.abs(Math.sin(i * 0.27) * Math.cos(i * 0.69)) +
                    "%",
                  animationDelay: -i * 0.13 + "s",
                }}
              />
            ))}
          </div>
          <button
            disabled={!synth || !lines.length}
            onClick={() => (active >= 0 ? stop() : play(0))}
          >
            {active >= 0 ? "■ 停止朗读" : "▶ 开始朗读"}
          </button>
        </div>
        <p role="status">
          {!synth
            ? "浏览器不支持语音，请使用云端合成。"
            : error || "点击任一句，从这里开始听。部分系统音色需要联网。"}
        </p>
        <div className="script-lines">
          {lines.map((l, i) => (
            <button
              key={i}
              disabled={!synth}
              aria-pressed={i === active}
              onClick={() => play(i)}
            >
              {l}
            </button>
          ))}
        </div>
        <Link to="/tts">云端合成与 MP3 播放 · 需个人访问码 ↗</Link>
      </div>
    </div>
  );
}
