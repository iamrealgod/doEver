import { ChevronRight, Palette, Puzzle, Compass } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import games from "./games.json";
import { usePlaySound } from "./sound";
import "./map.css";

const islands = import.meta.glob<string>("./*/island.svg", {
  eager: true,
  import: "default",
});
const bays = [
  ["art", "创作", Palette],
  ["puzzle", "解谜", Puzzle],
  ["explore", "探索", Compass],
] as const;
export default function MapPage() {
  const { play } = usePlaySound();
  const [params] = useSearchParams();
  const bay = bays.find(([id]) => id === params.get("bay"))?.[0] ?? "art";
  return (
    <main className="archipelago">
      <div className="island-horizon" />
      <div className="island-swell" />
      <h1 aria-label="儿童创意乐园">
        {Array.from("儿童创意乐园", (c, i) => (
          <span key={i} aria-hidden="true">
            {c}
          </span>
        ))}
      </h1>
      <nav aria-label="选择游戏">
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 600"
          preserveAspectRatio="none"
          className="sea-route"
        >
          <path d="M190 240C185 620 390 553 600 400S1050 550 1000 260" />
          <path d="M300 147C550 8 848 25 900 147S1100 560 600 470" />
        </svg>
        {games
          .filter((game) => game.bay === bay)
          .map((game) => (
            <Link
              key={game.slug}
              to={"/kids/" + game.slug + "/"}
              onClick={() => play("success")}
              aria-label={game.title}
            >
              <img
                draggable={false}
                src={islands["./" + game.slug + "/island.svg"]}
                width={360}
                height={280}
                alt=""
              />
              <strong>
                {game.title}
                <ChevronRight size={24} strokeWidth={3.5} />
              </strong>
            </Link>
          ))}
        <svg aria-hidden="true" viewBox="0 0 120 120" className="island-sail">
          <ellipse
            cx="60"
            cy="104"
            rx="53"
            ry="10"
            fill="#1686a4"
            opacity=".5"
          />
          <g strokeLinejoin="round" strokeLinecap="round">
            <path d="M55 12V88" stroke="#8b4935" strokeWidth="6" />
            <path d="M57 6L88 16 57 23Z" fill="#ff513c" />
            <path
              d="M61 23L107 76 61 73Z"
              fill="#fffcde"
              stroke="#fff"
              strokeWidth="4"
            />
            <path d="M47 30L12 78 47 74Z" fill="#ffdb58" />
            <path
              d="M7 81H113L95 101H25Z"
              fill="#f64c32"
              stroke="#c1392e"
              strokeWidth="3"
            />
            <path d="M9 82H111" stroke="#ffbd4f" strokeWidth="7" />
            <path
              d="M4 103Q15 110 27 104T52 104T76 104T101 104T118 104"
              stroke="white"
              strokeWidth="4"
              fill="none"
            />
          </g>
        </svg>
      </nav>
      <div className="bay-switch" role="group" aria-label="切换海湾">
        {bays.map(([id, label, Icon]) => (
          <Link
            key={id}
            aria-current={id === bay ? "page" : undefined}
            replace
            to={"?bay=" + id}
            onClick={() => play("tap")}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </div>
    </main>
  );
}
