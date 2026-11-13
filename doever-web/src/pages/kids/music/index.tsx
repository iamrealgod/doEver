import { useState } from "react";
import {
  Play,
  Square,
  Repeat,
  Plus,
  Undo2,
  Redo2,
  Trash2,
  Heart,
  BookOpen,
  Download,
  AudioLines,
  Turtle,
  Rabbit,
  HandMetal,
  Music2,
} from "lucide-react";
import { download } from "@/utils/output";
import { useArtworkAlbum } from "../useArtworkAlbum";
import { useWorkshop, loadAlbum } from "../useWorkshop";
import { StudioDialog } from "../StudioDialog";
import { isSong, sameSong, patterns, demo, blank } from "./score";
import { Grid } from "./Grid";
import { useBand } from "./useBand";
import { render } from "./audio";
import type { Song } from "./types";
import "./music.css";
const shelf = "doever.kids.songs";
const read = () => loadAlbum(shelf, isSong);
const instruments = ["木琴", "八音盒", "贝斯"];
export default function Music() {
  const {
    value: song,
    edit,
    undo,
    redo,
    unsaved,
  } = useWorkshop("doever.kids.band", demo, isSong);
  const album = useArtworkAlbum(shelf, read, 16);
  const [loop, repeat] = useState(true),
    [barIndex, select] = useState(0);
  const [menu, open] = useState(""),
    [challenge, focus] = useState(-1);
  const [status, tell] = useState(""),
    [busy, setBusy] = useState(false);
  const band = useBand(song, loop);
  const page = Math.min(barIndex, song.bars.length - 1),
    bar = song.bars[page],
    running = band.step >= 0;
  const empty = !song.bars.flat().some(Boolean);
  const pattern = page === 0 ? patterns[challenge] : undefined,
    solved = pattern && bar.every((v, i) => v === pattern.bar[i]);
  const playing = running ? Math.floor(band.step / 8) : -1;
  function replace(next: Song, index = 0) {
    band.stop();
    edit(next);
    focus(-1);
    select(index);
    tell("");
    open("");
  }
  function save(next: number[]) {
    if (next.every((v, i) => v === bar[i])) return;
    tell("");
    edit({ ...song, bars: song.bars.map((v, i) => (i === page ? next : v)) });
  }
  function showMenu(title: string) {
    band.stop();
    album.setRemove(undefined);
    tell("");
    open(title);
  }
  async function exportSong() {
    setBusy(true);
    try {
      download(await render(song), "音乐积木.wav");
      tell("乐曲已生成");
    } catch {
      tell("这次没能导出，试试收藏");
    } finally {
      setBusy(false);
    }
  }
  function history(act?: () => void) {
    band.stop();
    tell("");
    act?.();
  }
  return (
    <main className="band">
      <div className="band-stage">
        <section className="band-deck">
          <div className="band-controls">
            <button
              className="band-play"
              disabled={empty && !running}
              aria-label={running ? "停止" : "播放"}
              title={running ? "停止" : "播放"}
              onClick={running ? band.stop : band.start}
            >
              {running ? (
                <Square fill="currentColor" />
              ) : (
                <Play fill="currentColor" />
              )}
            </button>
            <button
              aria-label="循环播放"
              title="循环播放"
              aria-pressed={loop}
              onClick={() => repeat(!loop)}
            >
              <Repeat />
            </button>
            <label>
              <Turtle />
              <input
                aria-label="速度"
                type="range"
                min={60}
                max={160}
                step={5}
                value={song.tempo}
                onChange={(e) =>
                  edit({ ...song, tempo: Number(e.target.value) })
                }
              />
              <Rabbit />
              <b>{song.tempo}</b>
            </label>
            <div className="band-pages">
              {song.bars.map((_, i) => (
                <button
                  key={i}
                  aria-label={i ? "第二段" : "第一段"}
                  className={playing === i ? "sounding" : ""}
                  onClick={() => select(i)}
                  aria-pressed={page === i}
                >
                  {i ? "B" : "A"}
                </button>
              ))}
              {song.bars.length === 1 && (
                <button
                  title="加一段"
                  aria-label="加一段"
                  onClick={() => showMenu("接一段")}
                >
                  <Plus />
                </button>
              )}
            </div>
          </div>
          <Grid
            key={page}
            bar={bar}
            target={pattern?.bar}
            cursor={playing === page ? band.step % 8 : -1}
            save={save}
            listen={band.listen}
          />
          <div className="band-tools">
            <button
              title="撤销"
              aria-label="撤销"
              disabled={!undo}
              onClick={() => history(undo)}
            >
              <Undo2 />
            </button>
            <button
              title="重做"
              aria-label="重做"
              disabled={!redo}
              onClick={() => history(redo)}
            >
              <Redo2 />
            </button>
            <button
              title="清空这一段"
              aria-label="清空这一段"
              disabled={!bar.some(Boolean)}
              onClick={() => {
                band.stop();
                save(blank());
              }}
            >
              <Trash2 />
            </button>
            <button
              title="收藏乐曲"
              aria-label="收藏乐曲"
              disabled={empty}
              onClick={async () =>
                tell((await album.add(song, sameSong)) || "已收藏到乐谱本")
              }
            >
              <Heart />
            </button>
            <button onClick={() => showMenu("乐谱本")}>
              <BookOpen />
              乐谱本
            </button>
            <button
              title="下载 WAV"
              aria-label="下载 WAV"
              disabled={busy || empty}
              onClick={exportSong}
            >
              <Download />
            </button>
          </div>
        </section>
        <aside className="band-side">
          <div className="band-dj" data-playing={running}>
            <img
              draggable={false}
              src={new URL("./dj.svg", import.meta.url).href}
              alt=""
            />
          </div>
          <div className="band-voices">
            {instruments.map((name, i) => (
              <button
                key={name}
                aria-pressed={song.instrument === i}
                onClick={() => {
                  if (song.instrument !== i) edit({ ...song, instrument: i });
                  if (!running) band.listen(8, i);
                  tell("");
                }}
              >
                <AudioLines />
                {name}
              </button>
            ))}
          </div>
          <button className="band-game" onClick={() => showMenu("搭旋律")}>
            <Music2 />
            搭旋律
          </button>
          <div className="band-hint" role="status">
            {band.failed ? (
              "音频未开启，请重试"
            ) : unsaved ? (
              "无法保存草稿，请下载"
            ) : pattern ? (
              <>
                {status || (solved ? "合奏成功！" : pattern.title)}{" "}
                <button onClick={() => focus(-1)}>自由奏</button>
              </>
            ) : status ? (
              status
            ) : (
              <>
                <HandMetal size={20} />
                {empty
                  ? "来一颗音符"
                  : running
                    ? "跟着节奏加几拍"
                    : "点一点，听一听"}
              </>
            )}
          </div>
        </aside>
      </div>
      {menu && (
        <StudioDialog title={menu} close={() => open("")}>
          {menu === "接一段" &&
            ["空白", "重复 A", "倒着奏"].map((title, i) => (
              <div key={title} className="workshop-entry">
                <button
                  onClick={() =>
                    replace(
                      {
                        ...song,
                        bars: [
                          bar,
                          [blank(), bar.slice(), bar.slice().reverse()][i],
                        ],
                      },
                      1,
                    )
                  }
                >
                  {title}
                </button>
              </div>
            ))}
          {menu === "搭旋律" &&
            patterns.map(({ title }, i) => (
              <div key={title} className="workshop-entry">
                <button
                  onClick={() => {
                    replace({ ...song, bars: [blank()] });
                    focus(i);
                  }}
                >
                  {"♪".repeat(i + 1)} {title}
                </button>
              </div>
            ))}
          {menu === "乐谱本" && (
            <>
              {!album.items.length && <p>还没有收藏的乐曲</p>}
              {album.items.map((item, i) => (
                <div className="workshop-entry" key={i}>
                  <button onClick={() => replace(item)}>
                    {instruments[item.instrument]} · {item.tempo}
                    <span>
                      {item.bars.flat().map((v, j) => (
                        <i
                          key={j + ":" + v}
                          style={{
                            height: v ? 4 + (8 - Math.log2(v & -v)) * 2 : 2,
                          }}
                        />
                      ))}
                    </span>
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
              {status}
            </>
          )}
        </StudioDialog>
      )}
    </main>
  );
}
