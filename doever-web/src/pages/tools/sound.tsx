import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  CloudRain,
  Heart,
  Pause,
  Play,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  Wind,
} from "lucide-react";
import ToolSelect from "@/components/ToolSelect";
import { createMixer, validMix } from "@/utils/sound";
import "./sound.css";

const tracks = [
  { name: "雨声", Icon: CloudRain },
  { name: "风声", Icon: Wind },
  { name: "海浪", Icon: Waves },
  { name: "白噪声", Icon: AudioLines },
];
const scenes = [
  { name: "窗边听雨", mix: [70, 35, 0, 8], paper: "#d6d2ff" },
  { name: "海边散步", mix: [0, 35, 90, 0], paper: "#b2e5de" },
  { name: "林间小屋", mix: [12, 90, 0, 0], paper: "#d6e4ac" },
  { name: "深夜书房", mix: [0, 0, 0, 55], paper: "#ffc8ab" },
];

const key = "doever:sound";
function readFavorite() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (validMix(saved) && saved.some(Boolean)) return saved;
  } catch {
    /* 存储不可用时依然可以播放。 */
  }
  return null;
}

export default function Sound() {
  const [favorite, setFavorite] = useState(readFavorite);
  const [mix, setMix] = useState(favorite ?? scenes[0].mix);
  const [volume, setVolume] = useState(40);
  const [minutes, setMinutes] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [end, setEnd] = useState(0);
  const [now, tick] = useState(Date.now);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const player = useRef<{
    ctx: AudioContext;
    mixer: ReturnType<typeof createMixer>;
  } | null>(null);
  const levels = useRef([60, 60, 60, 40]);
  const equals = (values: number[]) => values.every((n, i) => n === mix[i]);
  const scene = scenes.find((s) => equals(s.mix));
  const saved = favorite && equals(favorite);
  const title = scene?.name ?? (saved ? "我的收藏" : "自由混音");
  const silent = !mix.some(Boolean) || !volume;

  function pause() {
    const active = player.current;
    player.current = null;
    if (active) void active.ctx.close();
    setPlaying(false);
    setEnd(0);
  }
  useEffect(() => {
    window.addEventListener("pagehide", pause);
    return () => {
      window.removeEventListener("pagehide", pause);
      void player.current?.ctx.close();
      player.current = null;
    };
  }, []);

  useEffect(() => {
    if (!end) return;
    function check() {
      const time = Date.now();
      tick(time);
      if (time >= end) {
        pause();
        setStatus("定时已结束");
      }
    }
    const id = window.setInterval(check, 500);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [end]);
  useEffect(() => {
    player.current?.mixer.mix(mix, volume);
  }, [mix, volume]);

  function sleep(value: number) {
    setMinutes(value);
    if (player.current) {
      const time = Date.now();
      tick(time);
      setEnd(value ? time + value * 60000 : 0);
      player.current.mixer.sleep(value * 60);
    }
  }
  function toggle() {
    setError("");
    setStatus("");
    if (playing) {
      pause();
      return;
    }
    let ctx: AudioContext | undefined;
    function failed() {
      pause();
      setError(
        "音频播放失败，请允许网页播放声音或换用支持 Web Audio 的浏览器重试。",
      );
    }
    try {
      ctx = new AudioContext();
      const mixer = createMixer(ctx);
      player.current = { ctx, mixer };
      mixer.mix(mix, volume);
      sleep(minutes);
      setPlaying(true);
      void ctx.resume().catch(() => {
        if (player.current?.ctx === ctx) failed();
      });
    } catch {
      if (ctx && !player.current) void ctx.close();
      failed();
    }
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(mix));
      setFavorite(mix);
      setStatus("已存到本机收藏");
    } catch {
      setStatus("无法保存收藏，请检查浏览器存储权限。");
    }
  }
  function change(values: number[]) {
    setStatus("");
    setMix(values);
  }
  function adjust(track: number, value: number) {
    if (value) levels.current[track] = value;
    change(mix.map((n, i) => (i === track ? value : n)));
  }
  const seconds = Math.max(0, Math.ceil((end - now) / 1000));
  const timer = [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return (
    <div className="sound-tool">
      <section
        className="sound-deck"
        style={{ backgroundColor: scene?.paper ?? "#ffda98" }}
        aria-label="播放器"
      >
        <div className="line">
          <strong>{title}</strong>
          <span>
            {playing ? (end ? timer + " 后停止" : "播放中") : "待播放"}
          </span>
        </div>
        <button
          className="sound-disc"
          aria-label={playing ? "暂停" : "播放"}
          data-active={playing}
          onClick={toggle}
          disabled={silent && !playing}
        >
          <span>
            {playing ? (
              <Pause size={32} fill="currentColor" />
            ) : (
              <Play size={32} fill="currentColor" />
            )}
          </span>
        </button>
        <label className="sound-volume">
          {volume ? <Volume2 size={22} /> : <VolumeX size={22} />}
          <input
            type="range"
            min={0}
            max={100}
            aria-label="总音量"
            value={volume}
            onChange={(e) => setVolume(+e.target.value)}
          />
          <span>{volume}%</span>
        </label>
        {(error || silent) && (
          <p role="alert">{error || "当前静音，请调高音量或开启声轨。"}</p>
        )}
      </section>
      <section className="sound-mixer" aria-label="混音">
        <div className="sound-scenes">
          {scenes.map((s) => (
            <button
              key={s.name}
              aria-pressed={scene === s}
              onClick={() => change(s.mix)}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div>
          {tracks.map(({ name, Icon }, i) => (
            <div key={name} className="sound-channel">
              <button
                aria-label={name}
                title={mix[i] ? "关闭" + name : "打开" + name}
                aria-pressed={!!mix[i]}
                onClick={() => {
                  if (mix[i]) levels.current[i] = mix[i];
                  adjust(i, mix[i] ? 0 : levels.current[i]);
                }}
              >
                <Icon size={20} />
                {name}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                aria-label={name + "音量"}
                value={mix[i]}
                onChange={(e) => adjust(i, +e.target.value)}
              />
              <span>{mix[i]}%</span>
            </div>
          ))}
        </div>
        <div className="line">
          <strong>
            <Timer size={20} />
            定时停止
          </strong>
          <ToolSelect
            label="定时停止"
            value={String(minutes)}
            onChange={(value) => sleep(Number(value))}
            options={[0, 1, 15, 25, 45, 60, 90].map((n) => ({
              value: String(n),
              label: n ? `${n} 分钟` : "不限时",
            }))}
          />
        </div>
        <div>
          <div className="actions">
            <button
              className="primary"
              onClick={save}
              disabled={!!saved || !mix.some(Boolean)}
            >
              <Heart size={18} fill={saved ? "currentColor" : "none"} />
              {saved ? "已收藏" : favorite ? "更新收藏" : "收藏混音"}
            </button>
            {favorite && !saved && (
              <button onClick={() => change(favorite)}>恢复收藏</button>
            )}
          </div>
          {status && <p role="status">{status}</p>}
        </div>
      </section>
    </div>
  );
}
