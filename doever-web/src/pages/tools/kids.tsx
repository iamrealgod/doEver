import { lazy, Suspense, useEffect, useRef } from "react";
import { ArrowLeft, Music, Speech, Volume2, VolumeX, X } from "lucide-react";
import { projects } from "@/projects";
import { Link, Navigate, useParams } from "react-router-dom";
import games from "@/pages/kids/games.json";
import { SoundContext } from "@/pages/kids/sound";
import { useParkAudio } from "@/pages/kids/useParkAudio";
import "@/pages/kids/kids.css";

const modules = import.meta.glob<{ default: React.ComponentType }>(
  "../kids/*/index.tsx",
);
const rooms = games.map((game) => ({
  ...game,
  Page: lazy(modules["../kids/" + game.slug + "/index.tsx"]),
}));
const MapPage = lazy(() => import("@/pages/kids/MapPage"));
const park = projects.find((project) => project.slug === "kids")!;
const channels = [
  ["music", "背景音乐", Music],
  ["effects", "游戏音效", Volume2],
  ["voice", "英语朗读", Speech],
] as const;

export default function Kids() {
  const slug = useParams()["*"]?.replace(/\/$/, "");
  const room = rooms.find((r) => r.slug === slug);
  const { title, description } = room ?? park;
  const dialog = useRef<HTMLDialogElement>(null);
  const composing = slug === "music";
  const audio = useParkAudio(composing);
  useEffect(() => {
    document.title = title + " · DoEver.";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", description);
    document
      .querySelectorAll("meta[data-tool],script[data-tool]")
      .forEach((el) => el.remove());
    window.scrollTo(0, 0);
    dialog.current?.close();
  }, [title, description]);
  if (slug && !room) return <Navigate replace to="/kids/" />;
  return (
    <SoundContext.Provider value={audio}>
      <div className={"kids-app kids-" + (slug || "map")}>
        <header className="kids-head">
          <Link
            to={room ? "/kids/?bay=" + room.bay : "/"}
            aria-label={room ? "回乐园" : "返回 DoEver 首页"}
          >
            <ArrowLeft size={22} strokeWidth={3} />
            {room ? (
              <span>回乐园</span>
            ) : (
              <img src="/logo.svg" width={100} alt="DoEver." />
            )}
          </Link>
          {room && <h1>{title}</h1>}
          <button
            title="声音设置"
            aria-label="声音设置"
            onClick={() => dialog.current?.showModal()}
          >
            {audio.effects || (!composing && (audio.music || audio.voice)) ? (
              <Volume2 />
            ) : (
              <VolumeX />
            )}
          </button>
        </header>
        <Suspense
          fallback={
            <div className="kids-loading" role="status">
              正在登岛…
            </div>
          }
        >
          {room ? <room.Page /> : <MapPage />}
        </Suspense>
        <dialog
          className="kids-audio"
          ref={dialog}
          aria-label="声音设置"
          onClick={(e) => {
            if (e.target === dialog.current) dialog.current.close();
          }}
        >
          <div>
            <div>
              <h2>声音设置</h2>
              <button
                aria-label="关闭"
                title="关闭"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            {channels
              .filter(([id]) => !composing || id === "effects")
              .map(([id, label, Icon]) => (
                <button
                  key={id}
                  role="switch"
                  aria-checked={audio[id]}
                  onClick={() => audio.change(id, !audio[id])}
                >
                  <Icon />
                  {composing ? "试听积木" : label}
                  <span aria-hidden="true" />
                </button>
              ))}
            {audio.unavailable && <p>设备暂时不能播放音乐和音效。</p>}
          </div>
        </dialog>
      </div>
    </SoundContext.Provider>
  );
}
