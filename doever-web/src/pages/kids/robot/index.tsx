import {
  Check,
  ChevronRight,
  Eraser,
  Flag,
  Hammer,
  Lightbulb,
  Map,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Star,
  StepBack,
  StepForward,
  Trash2,
  Undo2,
  Waves,
  X,
  Bot,
  ChevronsUp,
  ArrowRight,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlaySound } from "@/pages/kids/sound";
import { Board } from "./Board";
import { Sequence } from "./Sequence";
import {
  empty,
  isProgress,
  levels,
  limit,
  names,
  newProgress,
  placeTile,
  solve,
  trace,
  workshop,
} from "./engine";
import type { Direction, Program, Progress, Tile } from "./types";
import "./robot.css";

const key = "doever.kids.robot.v1";
const brushes = [
  ["#", Waves, "海水"],
  ["*", Star, "星星"],
  ["^", ChevronsUp, "弹簧"],
  ["S", Bot, "起点"],
  ["F", Flag, "终点"],
  [".", Eraser, "踏板"],
] as const;
const keys: Record<string, Direction> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
function load() {
  try {
    const data: Progress = JSON.parse(localStorage.getItem(key) ?? "null");
    if (isProgress(data)) return data;
  } catch {
    return newProgress();
  }
  return newProgress();
}

export default function Robot() {
  const { play } = usePlaySound();
  const [progress, setProgress] = useState(load);
  const [saved, setSaved] = useState(true);
  const [undo, setUndo] = useState<Progress[]>([]);
  const [brush, setBrush] = useState<Tile | undefined>(() =>
    progress.index === workshop && !progress.plans[workshop].moves.length
      ? "#"
      : undefined,
  );
  const [cursor, setCursor] = useState(0);
  const [running, setRunning] = useState(false);
  const [hint, setHint] = useState(false);
  const mapDialog = useRef<HTMLDialogElement>(null);
  const { index, island, solved, plans } = progress;
  const { moves, loops } = plans[index];
  const custom = index === workshop;
  const map = custom ? island : levels[index].map;
  const steps = trace(map, plans[index]),
    last = steps.length - 1,
    end = steps[last],
    current = steps[cursor];
  const won = current.done;
  const again = cursor === last && last > 0;
  const focus = cursor
    ? (cursor - 1) % moves.length
    : end.blocked
      ? (last - 1) % moves.length
      : -1;
  const extra = custom ? solve(island) : undefined;
  const invalid = custom && (!extra || extra.length > limit);
  const stars = Array.from(map).filter(
    (tile, i) => tile === "*" && current.stars & (1 << i),
  ).length;
  const starCount = map.split("*").length - 1;
  const nextHint =
    (hint || index === 0) &&
    !brush &&
    !cursor &&
    !end.done &&
    !end.blocked &&
    loops === 1 &&
    moves.length < limit
      ? solve(map, end)?.[0]
      : undefined;
  function save(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function reset() {
    setCursor(0);
    setRunning(false);
    setHint(false);
  }
  function edit(plan: Program, nextMap = island) {
    if (running || plan.moves.length > limit) return;
    play("tap");
    reset();
    setUndo([...undo.slice(-39), progress]);
    save({
      ...progress,
      island: nextMap,
      plans: plans.map((p, i) => (i === index ? plan : p)),
    });
  }
  function back() {
    if (!undo.length || running) return;
    reset();
    play("tap");
    save({ ...undo[undo.length - 1], solved });
    setUndo(undo.slice(0, -1));
  }
  function select(i: number) {
    reset();
    mapDialog.current?.close();
    setUndo([]);
    setBrush(i === workshop ? "#" : undefined);
    save({ ...progress, index: i });
    play("tap");
  }
  function openMap() {
    setRunning(false);
    mapDialog.current?.showModal();
    play("tap");
  }
  function step() {
    if (again || !last) return;
    const s = steps[cursor + 1];
    setCursor(cursor + 1);
    setHint(false);
    if (cursor + 1 === last) setRunning(false);
    if (s.done && !custom && !solved.includes(index))
      save({ ...progress, solved: [...solved, index] });
    play(
      s.done
        ? "finish"
        : s.blocked
          ? "hint"
          : s.stars !== current.stars
            ? "success"
            : "step",
    );
  }
  function toggle() {
    if (won && index < workshop - 1) return select(index + 1);
    if (won && !custom) return openMap();
    if (!last || brush || invalid) return;
    if (again) setCursor(0);
    setRunning(!running);
    setHint(false);
    play("tap");
  }
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(step, 470);
    return () => clearTimeout(id);
  });
  useEffect(() => {
    const pause = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, []);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        document.querySelector("dialog[open]") ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented ||
        brush ||
        running
      )
        return;
      if (keys[e.key]) {
        e.preventDefault();
        if (!e.repeat) edit({ moves: [...moves, keys[e.key]], loops });
      }
      if (e.key === "Backspace" && moves.length) {
        e.preventDefault();
        edit({ moves: moves.slice(0, -1), loops });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function paint(i: number) {
    if (!brush) return;
    const nextMap = placeTile(map, i, brush);
    if (nextMap !== map) edit(empty, nextMap);
    else play("hint");
  }
  function message() {
    if (won)
      return custom
        ? "自己的岛，通关啦！"
        : index === workshop - 1
          ? "群岛之旅完成！"
          : "到站啦，星星全收齐！";
    if (invalid)
      return extra ? "路线太长，再搭几块踏板吧" : "路断了，给机器人搭条路吧";
    if (brush)
      return brush === "*"
        ? "每座岛最多藏 3 颗星星"
        : brush === "^"
          ? "弹簧能让下一步跳两格"
          : "造一座岛，邀请家人来闯关";
    if (current.blocked || (!cursor && end.blocked))
      return (
        "第 " + (((last - 1) % moves.length) + 1) + " 步没地方落脚，换个方向吧"
      );
    if (running && !cursor) return "准备出发！";
    if (running || (cursor && !again))
      return (
        "第 " +
        cursor +
        " 步" +
        (loops > 1
          ? " · 第 " + Math.max(1, Math.ceil(cursor / moves.length)) + " 轮"
          : "")
      );
    if (end.done) return "路线接通啦，可以出发了！";
    if (again)
      return map[end.at] === "F"
        ? "还有星星没接到呀"
        : "再添几步，就能走得更远";
    if (moves.length === limit) return "指令装满了，试试短一点的路线";
    if (nextHint && (hint || moves.length > 0))
      return "下一步可以" + names[nextHint];
    if (hint)
      return loops > 1 ? "先试一轮，看看落脚点" : "这条路绕远啦，退一步试试";
    if (map[end.at] === "^" || index === 5) return "弹簧起跳，一步能走两格！";
    if (index === 3 || index === 8) return "找找重复的走法，挑战短指令";
    return starCount ? "收集星星，去红旗那里！" : "去红旗那里！";
  }
  return (
    <section
      className={"rc-sea rc-world-" + (custom ? 0 : Math.floor(index / 3))}
      aria-label="浮岛航线"
    >
      <div className="rc-layout">
        <div className="rc-scene">
          <div className="rc-mission">
            <button onClick={openMap} title="选择岛屿" aria-label="选择岛屿">
              <Map />
              {custom ? "我的小岛" : index + 1 + " · " + levels[index].name}
              <ChevronRight size={18} />
            </button>
            <div className="rc-stars">
              <Star fill="#ffcf31" stroke="#ac650d" /> {stars} / {starCount}
            </div>
          </div>
          <Board
            map={map}
            cursor={cursor}
            steps={steps}
            paint={brush ? paint : undefined}
          />
          <div className="rc-talk" role="status">
            <Bot aria-hidden size={26} />
            {message()}
          </div>
        </div>
        <div className="rc-console">
          <div className="rc-row rc-tools">
            <strong>{brush ? "造岛工坊" : "指令台"}</strong>
            <button
              onClick={back}
              disabled={!undo.length || running}
              title="撤销"
              aria-label="撤销"
            >
              <Undo2 />
            </button>
            {custom && !brush && (
              <button
                onClick={() => {
                  reset();
                  setBrush("#");
                }}
                disabled={running}
                title="造岛"
                aria-label="造岛"
              >
                <Hammer />
              </button>
            )}
            {!brush && (
              <>
                <button
                  onClick={() => edit(empty)}
                  disabled={running || (!moves.length && loops === 1)}
                  title="清空指令"
                  aria-label="清空指令"
                >
                  <Trash2 />
                </button>
                <button
                  aria-pressed={hint}
                  onClick={() => {
                    setCursor(0);
                    setHint(!hint);
                    play("hint");
                  }}
                  disabled={running}
                  title="提示"
                  aria-label="提示"
                >
                  <Lightbulb />
                </button>
              </>
            )}
          </div>
          {brush ? (
            <div className="rc-paint">
              {brushes.map(([tile, Icon, name]) => (
                <button
                  key={tile}
                  onClick={() => {
                    setBrush(tile);
                    play("tap");
                  }}
                  aria-pressed={tile === brush}
                >
                  <Icon />
                  {name}
                </button>
              ))}
              <button
                className="rc-go"
                disabled={invalid}
                onClick={() => {
                  setBrush(undefined);
                  play("tap");
                }}
              >
                <Play fill="currentColor" />
                试跑
              </button>
            </div>
          ) : (
            <>
              <Sequence
                moves={moves}
                focus={focus}
                cue={nextHint}
                blocked={!!current.blocked || (!cursor && !!end.blocked)}
                locked={running}
                edit={(next) => edit({ moves: next, loops })}
              />
              <div className="rc-row rc-playback">
                <button
                  title="回到起点"
                  aria-label="回到起点"
                  onClick={reset}
                  disabled={!cursor && !running}
                >
                  <RotateCcw />
                </button>
                <button
                  title="退一步"
                  aria-label="退一步"
                  disabled={!cursor || running}
                  onClick={() => setCursor(cursor - 1)}
                >
                  <StepBack />
                </button>
                <button
                  title="走一步"
                  aria-label="走一步"
                  disabled={running || again || !last}
                  onClick={step}
                >
                  <StepForward />
                </button>
                <button
                  disabled={running}
                  title="整组循环次数"
                  aria-label={"整组循环 " + loops + " 次"}
                  onClick={() => edit({ moves, loops: (loops % 4) + 1 })}
                  aria-pressed={loops > 1}
                >
                  <Repeat /> ×{loops}
                </button>
              </div>
              <button
                className="rc-go"
                disabled={!last || invalid}
                onClick={toggle}
              >
                {running ? (
                  <>
                    <Pause fill="currentColor" />
                    暂停
                  </>
                ) : won && !custom ? (
                  <>
                    {index === workshop - 1 ? "选岛" : "下一关"}
                    <ArrowRight />
                  </>
                ) : (
                  <>
                    <Play fill="currentColor" />
                    {again ? "再跑一次" : cursor ? "继续" : "出发"}
                  </>
                )}
              </button>
            </>
          )}
          {!saved && <span role="alert">浏览器无法保存进度</span>}
        </div>
      </div>
      <dialog ref={mapDialog} aria-label="岛屿地图">
        <div className="rc-row rc-tools">
          <strong>岛屿地图</strong>
          <button
            title="关闭"
            aria-label="关闭"
            onClick={() => mapDialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="rc-levels">
          {levels.map(({ name }, i) => (
            <button
              key={i}
              onClick={() => select(i)}
              aria-current={i === index}
            >
              <span>
                {i + 1}
                {solved.includes(i) && <Check aria-label="已到达" />}
              </span>
              {name}
            </button>
          ))}
        </div>
        <button className="rc-go" onClick={() => select(workshop)}>
          <Hammer />
          自由造岛
        </button>
      </dialog>
    </section>
  );
}
