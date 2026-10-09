import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  Bell,
  BellOff,
  Coffee,
  Crosshair,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  initialClock,
  readClock,
  finish,
  toggle,
  remaining,
  dialMinutes,
  durationLabel,
} from "@/utils/focus";
import "./focus.css";

const key = "doever:focus";
const presets = { focus: [15, 25, 45, 60], rest: [3, 5, 10, 15] };

function load() {
  try {
    return readClock(localStorage.getItem(key));
  } catch {
    return initialClock;
  }
}

function ring(ctx: AudioContext) {
  for (const [index, frequency] of [659, 988].entries()) {
    const start = ctx.currentTime + index * 0.22;
    const tone = ctx.createOscillator(),
      gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.12, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
    tone.connect(gain).connect(ctx.destination);
    tone.start(start);
    tone.stop(start + 1.4);
  }
}

export default function Focus() {
  const [clock, setClock] = useState(load);
  const [now, setNow] = useState(Date.now);
  const [storageError, setStorageError] = useState(false);
  const [hint, setHint] = useState("");
  const audio = useRef<AudioContext | null>(null);
  const { mode, task, deadline, paused, bell } = clock;
  const duration = clock[mode];
  const done = paused === 0,
    running = deadline !== null,
    busy = running || !!paused;
  const left = remaining(clock, now);
  const display = durationLabel(left);
  const today = new Date(now).toDateString() === clock.day;
  const label = mode === "focus" ? "专注" : "休息";
  const endTime = new Date(deadline ?? now + left).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const update = useCallback((next: typeof initialClock) => {
    setClock(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, []);
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === key || e.key === null) {
        setNow(Date.now());
        setClock(load());
      }
    }
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("storage", sync);
      void audio.current?.close();
    };
  }, []);
  useEffect(() => {
    function tick() {
      const time = Date.now();
      setNow(time);
      const next = finish(clock, time);
      if (next !== clock) {
        update(next);
        if (clock.bell && audio.current?.state === "running")
          ring(audio.current);
      }
    }
    const id = window.setInterval(tick, clock.deadline === null ? 15000 : 250);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("pageshow", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("pageshow", tick);
    };
  }, [clock, update]);

  useEffect(() => {
    // 首次挂载时等 Studio 完成页面标题和分享信息的初始化。
    const id = window.setTimeout(() => {
      const title = done
        ? label + "完成"
        : busy
          ? display + (running ? " " + label : " 已暂停")
          : "专注时钟";
      document.title = title + " · DoEver.";
    }, 0);
    return () => window.clearTimeout(id);
  }, [busy, done, running, display, label]);

  function armBell(preview = false) {
    const silent = () => setHint("浏览器未允许播放，到点仅在页面提示。");
    setHint("");
    try {
      const ctx = (audio.current ??= new AudioContext());
      void ctx
        .resume()
        .then(() => {
          if (preview && ctx.state === "running") ring(ctx);
        })
        .catch(silent);
    } catch {
      silent();
    }
  }
  function startPause() {
    const time = Date.now();
    setNow(time);
    if (!running && bell) armBell();
    const next = done
      ? {
          ...clock,
          mode: mode === "focus" ? ("rest" as const) : ("focus" as const),
        }
      : clock;
    update(toggle(next, time));
  }
  function select(minutes: number) {
    if (!busy && minutes >= 1 && minutes <= 60)
      update({ ...clock, [mode]: minutes, paused: null });
  }
  function dial(e: PointerEvent<SVGSVGElement>) {
    if (busy || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    if (e.type === "pointerdown") {
      if (e.button !== 0 || Math.hypot(x, y) < rect.width * 0.32) return;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const minutes = dialMinutes(x, y);
    if (
      e.currentTarget.hasPointerCapture(e.pointerId) &&
      (minutes !== duration || done)
    )
      select(minutes);
  }
  const progress = left / 60000;
  const status = done
    ? label + "完成"
    : running
      ? label + "中"
      : paused
        ? "已暂停"
        : label;
  const action = running
    ? "暂停"
    : done
      ? mode === "focus"
        ? "开始休息"
        : "开始专注"
      : paused
        ? "继续" + label
        : "开始" + label;
  return (
    <div className="focus-tool">
      <section className="focus-console" aria-label="倒计时">
        <div className="focus-face">
          <svg
            viewBox="0 0 360 360"
            aria-hidden="true"
            onPointerDown={dial}
            onPointerMove={dial}
            className={busy ? "" : "adjustable"}
          >
            {!busy && <title>拖动表圈调节时长</title>}
            <circle cx="180" cy="180" r="168" fill="#151616" stroke="#3b3d3d" />
            {Array.from({ length: 60 }, (_, i) => (
              <path
                key={i}
                transform={`rotate(${i * 6} 180 180)`}
                d={i % 5 === 0 ? "M180 26v22" : "M180 26v11"}
                stroke={i < progress ? "var(--dial)" : "#535555"}
                strokeWidth={i % 5 === 0 ? "4" : "2.5"}
              />
            ))}
            <circle
              cx="180"
              cy="26"
              r="8"
              fill="var(--dial)"
              stroke="#151616"
              strokeWidth="3"
              transform={`rotate(${progress * 6} 180 180)`}
            />
          </svg>
          <div className="focus-readout">
            <strong role="status">{status}</strong>
            <time role="timer">{display}</time>
            <span>
              {done
                ? "本轮 " + duration + " 分钟"
                : paused
                  ? "剩余时间"
                  : endTime + (running ? " 结束" : " 预计结束")}
            </span>
          </div>
        </div>
        <div className="focus-actions">
          <button
            aria-label="重置"
            title="重置"
            disabled={!done && !busy}
            onClick={() => {
              if (!busy || window.confirm("放弃本轮进度并重置计时？"))
                update({ ...clock, deadline: null, paused: null });
            }}
          >
            <RotateCcw size={20} />
          </button>
          <button className="focus-start" onClick={startPause}>
            {running ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" />
            )}
            {action}
          </button>
          <button
            aria-label="到点铃声"
            title={bell ? "关闭到点铃声" : "开启并试听到点铃声"}
            aria-pressed={bell}
            onClick={() => {
              update({ ...clock, bell: !bell });
              if (!bell) armBell(true);
              else setHint("");
            }}
          >
            {bell ? <Bell size={20} /> : <BellOff size={20} />}
          </button>
        </div>
        {hint && <p role="status">{hint}</p>}
      </section>
      <div className="focus-settings">
        <div className="focus-switch">
          {(["focus", "rest"] as const).map((m) => (
            <button
              key={m}
              disabled={busy}
              aria-pressed={m === mode}
              onClick={() => update({ ...clock, mode: m, paused: null })}
            >
              {m === "focus" ? (
                <>
                  <Crosshair size={18} />
                  专注
                </>
              ) : (
                <>
                  <Coffee size={18} />
                  休息
                </>
              )}
            </button>
          ))}
        </div>
        <label>
          这一轮，做什么？
          <input
            maxLength={60}
            value={task}
            placeholder="例如，读完第三章（选填）"
            onChange={(e) => update({ ...clock, task: e.target.value })}
          />
        </label>
        <div>
          <div className="line">
            <strong>{label}时长</strong>
            <div className="focus-step">
              <button
                disabled={busy || duration <= 1}
                aria-label="减少一分钟"
                onClick={() => select(duration - 1)}
              >
                <Minus size={18} />
              </button>
              <b>{duration} 分钟</b>
              <button
                disabled={busy || duration >= 60}
                aria-label="增加一分钟"
                onClick={() => select(duration + 1)}
              >
                <Plus size={18} />
              </button>
            </div>
          </div>
          <div className="focus-presets">
            {presets[mode].map((m) => (
              <button
                key={m}
                disabled={busy}
                aria-pressed={m === duration}
                onClick={() => select(m)}
              >
                {m} 分
              </button>
            ))}
          </div>
        </div>
        <div className="focus-stats">
          <strong>今日专注</strong>
          <div>
            <b>{today ? clock.rounds : 0}</b> 轮{" "}
            <b>{today ? clock.minutes : 0}</b> 分钟
          </div>
        </div>
        {storageError && (
          <p role="alert">本机存储不可用，刷新后无法恢复本次进度。</p>
        )}
      </div>
    </div>
  );
}
