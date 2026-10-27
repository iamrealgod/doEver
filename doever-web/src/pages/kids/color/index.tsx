import { useState, type PointerEvent } from "react";
import {
  BookHeart,
  Heart,
  Download,
  Trash2,
  Undo2,
  Redo2,
  ChevronRight,
  Lightbulb,
  FlaskConical,
  Goal,
  Droplet,
  Minus,
} from "lucide-react";
import { usePlaySound } from "../sound";
import { useArtworkAlbum } from "../useArtworkAlbum";
import { useWorkshop, loadAlbum } from "../useWorkshop";
import { StudioDialog } from "../StudioDialog";
import {
  counts,
  goals,
  hint,
  isExperiment,
  isRecipe,
  limit,
  matched,
  mix,
  paints,
  sameMix,
} from "./mix";
import { Flask, Butterfly } from "./Flask";
import { swatch } from "./swatch";
import type { Experiment, Recipe } from "./types";
import "./lab.css";

const key = "doever.kids.colors",
  read = () => loadAlbum(key, isRecipe);
const first: Experiment = { level: 0, drops: [] };
export default function ColorLab() {
  const { value, edit, undo, redo, unsaved } = useWorkshop(
    "doever.kids.lab",
    first,
    isExperiment,
  );
  const { drops, level } = value;
  const goal = goals[level],
    pigment = mix(drops)?.toString(),
    target = goal && mix(goal.drops)?.toString();
  const solved = !!goal && matched(drops, goal.drops);
  const [clue, show] = useState(false),
    [dialog, open] = useState(""),
    [message, tell] = useState("");
  const [drag, setDrag] = useState<{
    id: number;
    i: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
  } | null>(null);
  const needed = goal && !solved && hint(drops, goal.drops),
    tips = needed && (clue || (!level && drops.length === 0)) ? needed : null;
  const formula = counts(drops);
  const { play } = usePlaySound();
  const album = useArtworkAlbum(key, read, 24);
  function reset() {
    tell("");
    show(false);
    album.setRemove(undefined);
    open("");
  }
  function change(next: Recipe, n = level) {
    reset();
    edit({ level: n, drops: next });
    play(n >= 0 && matched(next, goals[n].drops) ? "finish" : "tap");
  }
  function add(i: number) {
    if (drops.length >= limit) {
      tell("瓶子满啦，先取出一滴");
      play("hint");
      return;
    }
    change([...drops, i]);
  }
  function remove(i: number) {
    change(drops.filter((_, j) => j !== drops.lastIndexOf(i)));
  }
  function drop(e: PointerEvent<HTMLButtonElement>) {
    if (!drag || e.pointerId !== drag.id) return;
    setDrag(null);
    if (
      Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 12 ||
      document.elementFromPoint(e.clientX, e.clientY)?.closest(".lab-vessel")
    )
      add(drag.i);
  }
  function menu(name: string) {
    reset();
    open(name);
  }
  return (
    <main className="lab">
      <div className="lab-inner">
        <div className="lab-toolbar">
          <button aria-pressed={!goal} onClick={() => change(drops, -1)}>
            <FlaskConical />
            自由调色
          </button>
          <button aria-pressed={!!goal} onClick={() => menu("调色挑战")}>
            <Goal />
            调色挑战
          </button>
          <button onClick={() => menu("配方册")}>
            <BookHeart />
            配方册
          </button>
        </div>
        <section className="lab-table">
          <div className="lab-target">
            <Butterfly color={target ?? pigment ?? "#fff"} />
            <strong>{goal ? goal.name : "我的新颜色"}</strong>
            {goal ? (
              <small>
                {level + 1} / {goals.length}
              </small>
            ) : (
              <small>{pigment ?? "自由调色"}</small>
            )}
            {solved ? (
              <button
                className="lab-next"
                onClick={() =>
                  level === goals.length - 1
                    ? change(drops, -1)
                    : change([], level + 1)
                }
              >
                {level === goals.length - 1 ? "自由调色" : "下一色"}
                <ChevronRight />
              </button>
            ) : (
              goal && (
                <button
                  aria-pressed={clue}
                  onClick={() => {
                    tell("");
                    show(!clue);
                    play("hint");
                  }}
                >
                  <Lightbulb />
                  提示
                </button>
              )
            )}
          </div>
          <div className="lab-vessel">
            <Flask
              key={level + "-" + drops.length}
              from={drops.at(-1)}
              pigment={pigment}
              solved={solved}
            />
            <div role="status">
              {unsaved
                ? "草稿未保存，请下载"
                : message ||
                  (solved
                    ? "调出来啦！"
                    : tips
                      ? (tips.remove ? "取走一滴" : "加入一滴") +
                        paints[tips.id][0]
                      : !pigment
                        ? "选一滴颜色"
                        : goal
                          ? "和蝴蝶比一比"
                          : pigment)}
            </div>
          </div>
          <div className="lab-recipe">
            <strong>
              {drops.length} / {limit} 滴
            </strong>
            <div className="lab-list">
              {formula.map(
                (count, i) =>
                  count > 0 && (
                    <button
                      key={i}
                      aria-label={"取走一滴" + paints[i][0]}
                      title={"取走一滴" + paints[i][0]}
                      className={
                        tips?.remove && tips.id === i ? "lab-needed" : ""
                      }
                      onClick={() => remove(i)}
                    >
                      <Droplet strokeWidth={1.5} fill={paints[i][1]} />
                      {count}
                      <Minus size={16} />
                    </button>
                  ),
              )}
            </div>
            <div className="lab-edits">
              <button
                disabled={!undo}
                title="撤销"
                aria-label="撤销"
                onClick={() => {
                  reset();
                  undo?.();
                }}
              >
                <Undo2 />
              </button>
              <button
                disabled={!redo}
                title="重做"
                aria-label="重做"
                onClick={() => {
                  reset();
                  redo?.();
                }}
              >
                <Redo2 />
              </button>
              <button
                disabled={!pigment}
                title="清空"
                aria-label="清空"
                onClick={() => change([])}
              >
                <Trash2 />
              </button>
            </div>
            <div className="lab-edits">
              <button
                disabled={!pigment}
                onClick={async () =>
                  tell((await album.add(drops, sameMix)) || "配方收藏好啦")
                }
              >
                <Heart size={21} />
                收藏
              </button>
              <button
                disabled={!pigment}
                title="下载配方图"
                aria-label="下载配方图"
                onClick={() =>
                  void swatch(drops).catch(() => tell("没能下载，请重试"))
                }
              >
                <Download />
              </button>
            </div>
          </div>
        </section>
        <div className="lab-shelf">
          {paints.map(([name, color], i) => (
            <button
              className={
                tips && !tips.remove && tips.id === i ? "lab-needed" : ""
              }
              key={name}
              aria-label={"加入一滴" + name}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0 || drag) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({
                  id: e.pointerId,
                  i,
                  startX: e.clientX,
                  startY: e.clientY,
                  x: e.clientX,
                  y: e.clientY,
                });
              }}
              onPointerMove={(e) => {
                if (drag?.id === e.pointerId)
                  setDrag({ ...drag, x: e.clientX, y: e.clientY });
              }}
              onLostPointerCapture={(e) => {
                if (drag?.id === e.pointerId) setDrag(null);
              }}
              onPointerCancel={() => setDrag(null)}
              onPointerUp={drop}
              onClick={(e) => {
                if (e.detail === 0) add(i);
              }}
            >
              <svg viewBox="0 0 84 100" aria-hidden="true">
                <path
                  d="M30 22V41Q6 43 6 65V81Q6 96 23 96H61Q78 96 78 81V65Q78 43 54 41V22Z"
                  fill="#f5fcff"
                  stroke="#395976"
                  strokeWidth="4"
                />
                <rect
                  x="26"
                  y="3"
                  width="32"
                  height="28"
                  rx="6"
                  fill="#d5894f"
                  stroke="#785438"
                  strokeWidth="3"
                />
                <path
                  d="M33 11h8m7 7h2"
                  stroke="#ffc270"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <rect
                  x="21"
                  y="22"
                  width="42"
                  height="12"
                  rx="6"
                  fill="#a2edf4"
                  stroke="#395976"
                  strokeWidth="4"
                />
                <path
                  d="M11 62Q24 47 44 57T73 56V81Q73 91 61 91H23Q11 91 11 81Z"
                  fill={color}
                  stroke="#20344f22"
                  strokeWidth="2"
                />
                <path
                  d="M13 77Q40 93 73 75V82Q73 91 61 91H23Q11 91 13 77"
                  fill="#162550"
                  opacity=".13"
                />
                <path
                  d="M20 71Q17 61 28 58"
                  fill="none"
                  stroke="#fff"
                  strokeWidth="6"
                  opacity=".8"
                  strokeLinecap="round"
                />
              </svg>
              {name}
            </button>
          ))}
        </div>
        {drag && (
          <Droplet
            className="lab-flying"
            style={{ left: drag.x, top: drag.y }}
            size={55}
            fill={paints[drag.i][1]}
            strokeWidth={1.5}
          />
        )}
      </div>
      {dialog && (
        <StudioDialog title={dialog} close={reset}>
          {dialog === "调色挑战" ? (
            goals.map((item, i) => (
              <div className="workshop-entry" key={item.name}>
                <button onClick={() => change([], i)}>
                  <Droplet fill={mix(item.drops)?.toString()} />
                  {i + 1} · {item.name}
                </button>
              </div>
            ))
          ) : (
            <>
              {!album.items.length && <p>还没有收藏的配方</p>}
              {album.items.map((recipe, i) => (
                <div key={i} className="workshop-entry">
                  <button onClick={() => change(recipe, -1)}>
                    <Droplet fill={mix(recipe)?.toString()} />
                    {mix(recipe)?.toString()} · {recipe.length} 滴
                  </button>
                  <button
                    aria-label={album.remove === i ? "确认移除" : "移除"}
                    onClick={async () => {
                      if (album.remove !== i) album.setRemove(i);
                      else tell(await album.erase(i));
                    }}
                  >
                    {album.remove === i ? "确认移除" : <Trash2 />}
                  </button>
                </div>
              ))}
              {message}
            </>
          )}
        </StudioDialog>
      )}
    </main>
  );
}
