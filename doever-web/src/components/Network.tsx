import { useState } from "react";
import { profile } from "@/profile";
const nodes = [
  "Product",
  "Design",
  "Coding",
  "Testing",
  "Research",
  "DevOps",
].map((name, i) => ({
  name,
  x: 260 + 168 * Math.sin((i * Math.PI) / 3),
  y: 230 - 168 * Math.cos((i * Math.PI) / 3),
}));
const paths = [
  [0, 1, 2, 3, 5],
  [4, 0, 2, 3],
  [2, 3, 5, 2],
  [4, 0, 1, 3],
];
export default function Network() {
  const [current, set] = useState(0);
  const flow = paths[current];
  return (
    <div className="network">
      <div>
        {profile.skills.map(([name, title, body, tags], i) => (
          <button
            key={name}
            aria-pressed={current === i}
            onFocus={() => set(i)}
            onClick={() => set(i)}
            onMouseEnter={() => set(i)}
          >
            <small>{name}</small>
            <strong>{title}</strong>
            <span className="fold" aria-hidden={current !== i}>
              <span>
                {body}
                <code>{tags}</code>
              </span>
            </span>
          </button>
        ))}
      </div>
      <svg
        viewBox="0 0 520 460"
        role="img"
        aria-label="以人为中心的六个智能体协作示意图"
        onPointerMove={(e) => {
          const el = e.currentTarget,
            r = el.getBoundingClientRect();
          el.style.translate = matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "none"
            : ((e.clientX - r.left) / r.width - 0.5) * 12 +
              "px " +
              ((e.clientY - r.top) / r.height - 0.5) * 12 +
              "px";
        }}
      >
        {[74, 120, 168, 210].map((r) => (
          <circle
            key={r}
            cx="260"
            cy="230"
            r={r}
            fill="none"
            stroke="#383838"
            strokeDasharray={r === 168 ? "none" : "3 6"}
          />
        ))}
        {nodes.map((n) => (
          <path key={n.name} d={"M260 230L" + n.x + " " + n.y} stroke="#555" />
        ))}
        {paths.map((path, i) => (
          <g
            key={i}
            style={{
              opacity: current === i ? 1 : 0,
              transition: "opacity .45s",
            }}
          >
            {path.map((n, j) => {
              const from = j ? nodes[path[j - 1]] : { x: 260, y: 230 },
                to = nodes[n],
                d = "M" + from.x + " " + from.y + "L" + to.x + " " + to.y;
              return (
                <g key={j}>
                  <path d={d} stroke="#ff5c00" fill="none" />
                  <circle
                    r="4"
                    fill="#ff803b"
                    className="signal"
                    style={{
                      offsetPath: 'path("' + d + '")',
                      animationDelay: -j * 0.45 + "s",
                    }}
                  />
                </g>
              );
            })}
          </g>
        ))}
        {nodes.map(({ name, x, y }, i) => (
          <g key={name}>
            <circle
              cx={x}
              cy={y}
              r="6"
              fill={flow.includes(i) ? "#ff5c00" : "#888"}
            />
            <text
              x={x}
              y={y + (y > 230 ? 24 : -16)}
              textAnchor="middle"
              fill="white"
              fontSize="15"
            >
              {name} Agent
            </text>
          </g>
        ))}
        <circle cx="260" cy="230" r="46" fill="#101010" stroke="#ff5c00" />
        <text x="260" y="235" textAnchor="middle" fill="white">
          HUMAN
        </text>
      </svg>
    </div>
  );
}
