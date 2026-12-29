import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Ear,
  Hand,
  Image,
  Languages,
  Lightbulb,
  Map,
  Pointer,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePlaySound } from "@/pages/kids/sound";
import { ObjectArt, Guide } from "./Art";
import {
  maps,
  collect,
  locations,
  modes,
  newGame,
  replay,
  restore,
  steps,
  storageKey,
  type English,
  type Game,
  type Treasure,
} from "./game";
import { useEnglish } from "./useEnglish";
import { World } from "./World";
import "./treasure.css";

function load() {
  try {
    return restore(localStorage.getItem(storageKey));
  } catch {
    return newGame();
  }
}
const modeIcons = [Image, Languages, Search, Hand];
const all = maps.flat();

export default function EnglishTreasure() {
  const [game, update] = useState(load);
  const [unsaved, warn] = useState(false);
  const [modal, open] = useState<"map" | "book" | null>(null);
  const [page, setPage] = useState(game.place);
  const dialog = useRef<HTMLDialogElement>(null);
  const [help, hint] = useState(false);
  const [selected, select] = useState<Treasure | null>(null);
  const [report, show] = useState<"collect" | "name" | null>(null);
  const { play, voice, setVoice } = usePlaySound();
  const { read, stop, reading, unavailable } = useEnglish(voice, setVoice);
  const { place, mode, stamps, rounds } = game;
  function stampCount(i: number) {
    return maps[i].filter(([word]) => stamps.includes(word)).length;
  }
  const { found, words } = rounds[place];
  const scene = maps[place];
  const free = mode === 3;
  const target = free ? selected : scene.find((w) => w[0] === words[found]);
  const done = !free && found === steps;
  const clue = mode === 2 ? target?.[2] : target?.[0];
  const reveal = mode === 0 || free || help;
  const first = !stamps.length && mode === 0;
  function save(next: Game) {
    update(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  useEffect(() => {
    if (!report || free) return;
    const timeout = window.setTimeout(() => show(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [report, free, selected]);
  function change(next: Game) {
    stop();
    show(null);
    select(null);
    hint(false);
    save(next);
    dialog.current?.close();
    play("tap");
  }
  function view(tab: "map" | "book") {
    stop();
    setPage(place);
    open(tab);
    dialog.current?.showModal();
    play("tap");
  }
  function turnPage(by: number) {
    stop();
    setPage((page + by + maps.length) % maps.length);
    play("tap");
  }
  function pick(item: Treasure) {
    select(item);
    const word = item[0];
    const next = collect(game, word);
    if (next !== game) {
      save(next);
      hint(false);
      show("collect");
    } else {
      show("name");
    }
    const cue =
      next !== game
        ? found + 1 === steps
          ? "finish"
          : "success"
        : free
          ? "tap"
          : "hint";
    read(word, false, () => play(cue));
  }
  function say(text: English) {
    if (text === reading) stop();
    else read(text, true);
  }
  return (
    <section className="hunt" data-location={place} aria-label="英语寻宝记">
      <div className="hunt-hud">
        <button
          className="hunt-map"
          aria-label={"换地图，当前在" + locations[place]}
          onClick={() => view("map")}
        >
          <Map />
          {locations[place]}
          <ChevronRight size={18} />
        </button>
        <div className="hunt-brief">
          <Guide />
          <div className="hunt-note">
            {done ? (
              <>
                <Sparkles />
                <strong>这一组集齐啦！</strong>
              </>
            ) : (
              <>
                {target && reveal && (
                  <div className="hunt-picture">
                    <ObjectArt word={target[0]} />
                  </div>
                )}
                <div aria-live="polite">
                  {target ? (
                    <>
                      <strong
                        lang="en"
                        className={mode === 2 ? "hunt-riddle" : ""}
                      >
                        {clue}
                      </strong>
                      <span>
                        {reveal
                          ? mode === 2
                            ? target[3]
                            : target[1]
                          : mode === 2
                            ? "猜一猜，这是哪件宝物？"
                            : "找找这个单词"}
                      </span>
                    </>
                  ) : (
                    <strong>想听哪个？</strong>
                  )}
                </div>
                {clue && (
                  <button
                    className="hunt-speak"
                    aria-label={
                      (!voice ? "打开语音并" : reading === clue ? "停止" : "") +
                      "朗读线索"
                    }
                    title={
                      !voice
                        ? "打开语音并朗读"
                        : reading === clue
                          ? "停止朗读"
                          : "朗读线索"
                    }
                    data-speaking={reading === clue}
                    onClick={() => say(clue)}
                  >
                    {voice ? <Volume2 /> : <VolumeX />}
                  </button>
                )}
                {!free && (
                  <button
                    className="hunt-help"
                    aria-pressed={help}
                    aria-label="提示"
                    onClick={() => {
                      hint(!help);
                      play("tap");
                    }}
                  >
                    <Lightbulb />
                    <small>提示</small>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <button
          className="hunt-book"
          aria-label={"邮票册，收集了" + stamps.length + "枚"}
          onClick={() => view("book")}
        >
          <BookOpen />
          邮票册<b>{stamps.length}</b>
        </button>
      </div>
      <div className="hunt-scene" aria-label={locations[place]}>
        <World place={place} />
        {scene.map((item) => {
          const [word, name, , , x, y, size] = item;
          const active = !done && selected === item && !!report;
          const marked = word === target?.[0] && (first || help);
          return (
            <button
              key={word}
              aria-label={word + " " + name}
              onClick={() => pick(item)}
              disabled={done}
              className="hunt-object"
              data-light={marked}
              data-picked={active}
              style={{
                left: x + "%",
                top: y + "%",
                width: `min(${size}%,${size * 1.85}cqh)`,
              }}
            >
              <ObjectArt word={word} />
              {marked && (
                <Pointer className="hunt-pointer" size={44} fill="#fff" />
              )}
              {!free && words.slice(0, found).includes(word) && (
                <Check strokeWidth={4} className="hunt-check" />
              )}
              {active && (
                <span
                  className="hunt-label"
                  data-bottom={y < 28}
                  data-edge={x < 23 ? "left" : x > 77 ? "right" : ""}
                  data-hit={report === "collect"}
                >
                  {report === "collect" && <Sparkles size={16} />}
                  <span lang="en">{word}</span> {name}
                </span>
              )}
            </button>
          );
        })}
        {done && (
          <div className="hunt-postcard">
            <strong>{locations[place]} · 5 枚纪念邮票</strong>
            <div className="hunt-row">
              {words.map((word) => (
                <button
                  key={word}
                  aria-label={voice ? "重听 " + word : word}
                  disabled={!voice}
                  onClick={() => say(word)}
                >
                  <ObjectArt word={word} />
                  <span lang="en">{word}</span>
                </button>
              ))}
            </div>
            <div className="hunt-row">
              <button onClick={() => change(replay(game))}>
                <RotateCcw />
                再找一组
              </button>
              <button onClick={() => view("map")}>
                <Map />
                换地图
              </button>
            </div>
          </div>
        )}
        {(unavailable || unsaved) && (
          <span role="status" className="hunt-alert">
            {unsaved ? "此浏览器无法保存进度。" : ""}
            {unavailable ? "语音播放失败，请再点一次。" : ""}
          </span>
        )}
      </div>
      <div className="hunt-tools">
        <div role="group" aria-label="玩法" className="hunt-modes">
          {modes.map((title, i) => {
            const Icon = modeIcons[i];
            return (
              <button
                key={title}
                aria-pressed={i === mode}
                onClick={() => {
                  if (mode !== i) change({ ...game, mode: i });
                }}
              >
                <Icon size={20} />
                {title}
              </button>
            );
          })}
        </div>
        <div className="hunt-progress" aria-label={"找到了" + found + "件"}>
          {free ? (
            <>
              <Ear />
              听听每件宝物的名字
            </>
          ) : (
            <>
              <span>
                {found} / {steps}
              </span>
              {words.map((w, i) =>
                i < found ? (
                  <button
                    key={w}
                    aria-label={voice ? "重听 " + w : w}
                    disabled={!voice}
                    onClick={() => say(w)}
                  >
                    <ObjectArt word={w} />
                  </button>
                ) : (
                  <i key={w} data-next={i === found}>
                    {i + 1}
                  </i>
                ),
              )}
            </>
          )}
        </div>
      </div>
      <dialog
        ref={dialog}
        className="hunt-modal"
        aria-label={modal === "book" ? "邮票册" : "换地图"}
        onClose={() => {
          stop();
          open(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <div className="hunt-row">
            <strong>
              {modal === "book"
                ? `邮票册 · ${stamps.length} / ${all.length}`
                : "选一张藏宝图"}
            </strong>
            <button aria-label="关闭" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </div>
          {modal === "book" && (
            <>
              {!voice && (
                <button className="hunt-unmute" onClick={() => setVoice(true)}>
                  <VolumeX />
                  打开语音
                </button>
              )}
              {unavailable && (
                <span role="status">语音播放失败，请再点一次。</span>
              )}
              <div className="hunt-pages">
                <button aria-label="上一页" onClick={() => turnPage(-1)}>
                  <ChevronLeft />
                </button>
                <h3 aria-live="polite">
                  {locations[page]} · {stampCount(page)} / {maps[page].length}
                </h3>
                <button aria-label="下一页" onClick={() => turnPage(1)}>
                  <ChevronRight />
                </button>
              </div>
              <div className="hunt-stamps">
                {maps[page].map(([word, name]) =>
                  stamps.includes(word) ? (
                    <button
                      key={word}
                      disabled={!voice}
                      data-speaking={reading === word}
                      onClick={() => say(word)}
                    >
                      <ObjectArt word={word} />
                      <b lang="en">{word}</b>
                      {name}
                    </button>
                  ) : (
                    <span key={word}>
                      <ObjectArt word={word} />
                    </span>
                  ),
                )}
              </div>
            </>
          )}
          {modal === "map" && (
            <div className="hunt-destinations">
              {locations.map((name, i) => (
                <button
                  key={name}
                  aria-current={place === i}
                  className="hunt-destination"
                  onClick={() => change({ ...game, place: i })}
                >
                  <ObjectArt word={maps[i][0][0]} />
                  <span>
                    {name}
                    <small>
                      {stampCount(i) === maps[i].length ? (
                        <Check size={16} />
                      ) : (
                        <BookOpen size={14} />
                      )}
                      {stampCount(i)} / {maps[i].length}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </dialog>
    </section>
  );
}
