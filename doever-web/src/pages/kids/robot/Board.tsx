import { size } from "./engine";
import type { Step } from "./types";

const x = (i: number) => 72 + (i % size) * 96;
const y = (i: number) => 80 + Math.floor(i / size) * 82;
const point = (i: number) => x(i) + "," + y(i);
const tileNames: Record<string, string> = {
  ".": "踏板",
  "#": "海水",
  "*": "星星",
  S: "机器人",
  F: "红旗",
  "^": "弹簧",
};

function Toys() {
  return (
    <defs>
      <linearGradient id="rc-top" x1="0" y1="0" x2="0.2" y2="1">
        <stop stopColor="#fffcdf" />
        <stop offset="1" stopColor="#f5ddac" />
      </linearGradient>
      <linearGradient id="rc-star" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff478" />
        <stop offset="1" stopColor="#ffbd14" />
      </linearGradient>
      <g id="rc-tile">
        <rect
          x="-48"
          y="-18"
          width="96"
          height="79"
          rx="14"
          fill="#145368"
          opacity=".2"
        />
        <rect x="-47" y="-39" width="94" height="97" rx="14" fill="#8e583e" />
        <rect x="-47" y="-39" width="94" height="91" rx="14" fill="#cc8757" />
        <rect x="-47" y="-39" width="94" height="84" rx="14" fill="#efa868" />
        <rect
          x="-47"
          y="-40"
          width="94"
          height="80"
          rx="14"
          fill="url(#rc-top)"
        />
        <path
          d="M-42 -20v-6q0 -9 10 -9h60"
          stroke="#fff"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          opacity=".8"
        />
        <path
          d="M41 21v5q0 8 -8 8H13"
          stroke="#d6a76f"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          opacity=".45"
        />
        <path
          d="M-34 20h5m5 6h8m41-50h6"
          stroke="#dfbd7b"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".52"
        />
      </g>
      <g id="rc-bush">
        <ellipse cy="22" rx="37" ry="20" fill="#1c6a79" opacity=".26" />
        <ellipse
          cy="18"
          rx="35"
          ry="19"
          stroke="#f5ffed"
          strokeWidth="2"
          fill="#dda057"
        />
        <ellipse cy="10" rx="35" ry="18" fill="#ffe4a0" />
        <path
          d="M-28 7 Q-32 -13 -10 -16Q-9 -38 12 -27Q28 -21 21 -5Q38 -1 26 12Q8 24 -13 19Q-30 18 -28 7Z"
          fill="var(--bush-dark)"
        />
        <circle cx="-15" cy="-1" r="15" fill="var(--bush-mid)" />
        <circle cx="5" cy="-16" r="18" fill="var(--bush-mid)" />
        <circle cx="17" cy="1" r="13" fill="var(--bush)" />
        <path
          d="M-22 -5l4 -3 M-4 -19Q-4 -25 5 -25"
          fill="none"
          stroke="var(--bush)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <g fill="#fffcda">
          <circle cx="-9" cy="8" r="3" />
          <circle cx="0" cy="5" r="3" />
          <circle cx="12" cy="-11" r="3" />
        </g>
      </g>
      <g id="rc-sail">
        <ellipse cy="24" rx="35" ry="6" fill="#126388" opacity=".27" />
        <g className="rc-float">
          <path
            d="M-31 8H31L20 24H-18Z"
            fill="#f66647"
            stroke="#934936"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M-23 13H23"
            stroke="#ffbc59"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M-2 8V-34" stroke="#693e33" strokeWidth="4" />
          <path d="M-6 -28L-29 3H-6ZM3 -28V3H27Z" fill="#fffdf4" />
          <path d="M-2 -39V-25L15 -32Z" fill="#ff5844" />
        </g>
      </g>
      <g id="rc-star-token">
        <ellipse cy="19" rx="21" ry="7" fill="#b67930" opacity=".32" />
        <g className="rc-float">
          <path
            d="M0 -31L9 -14L29 -11L14 3L18 21L0 12L-18 21L-14 3L-29 -11L-9 -14Z"
            fill="url(#rc-star)"
            stroke="#e6880c"
            strokeWidth="6"
            strokeLinejoin="round"
          />
          <path
            d="M-19 -8L-6 -10L0 -22"
            fill="none"
            stroke="#fffbd8"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M-34 -28v12m-6 -6h12M28 6v10m-5 -5h10"
            stroke="#fff"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </g>
      </g>
      <g id="rc-flag">
        <ellipse cx="-10" cy="21" rx="26" ry="8" fill="#bb783e" opacity=".45" />
        <rect x="-31" y="9" width="42" height="15" rx="7" fill="#31526c" />
        <ellipse cx="-10" cy="12" rx="21" ry="6" fill="#6f9aa4" />
        <path
          d="M-10 12v-56"
          stroke="#294156"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M-7 -37C10 -52 18 -32 35 -39V-7C18 2 9 -17 -7 -4Z"
          fill="#ff534a"
          stroke="#c53a44"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M3 -24l6 6 12 -11"
          stroke="#fff9e3"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="-10" cy="-44" r="6" fill="#ffb427" />
      </g>
      <g id="rc-spring">
        <ellipse cy="18" rx="32" ry="11" fill="#245670" />
        <path
          d="M-18 -5L18 0L-18 10L18 17"
          stroke="#29747f"
          strokeWidth="6"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x="-33" y="-24" width="66" height="25" fill="#06979e" rx="11" />
        <ellipse
          cy="-21"
          rx="33"
          ry="12"
          fill="#4ce8cf"
          stroke="#158e93"
          strokeWidth="3"
        />
        <path
          d="M-13 -18L0 -25L13 -18"
          fill="none"
          stroke="#fff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g
        id="rc-bot"
        stroke="#253c52"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <ellipse
          cy="27"
          rx="36"
          ry="9"
          fill="#8c5a37"
          opacity=".32"
          stroke="none"
        />
        <rect x="-21" y="8" width="42" height="19" rx="8" fill="#ffc143" />
        <rect x="-35" y="6" width="15" height="24" rx="6" fill="#44667b" />
        <rect x="20" y="6" width="15" height="24" rx="6" fill="#44667b" />
        <path d="M-34 17h13m-12 7h11m13 -5h17m14 -2h12m-12 7h11" />
        <path d="M-18 -30l-6 -16" strokeWidth="4" />
        <circle cx="-25" cy="-48" r="6" fill="#ff7142" />
        <rect x="-41" y="-18" width="82" height="21" rx="9" fill="#ff9842" />
        <rect x="-34" y="-37" width="68" height="51" rx="20" fill="#ffc348" />
        <rect
          x="-33"
          y="-36"
          width="66"
          height="46"
          rx="18"
          fill="#fffdf1"
          stroke="none"
        />
        <rect x="-25" y="-27" width="50" height="32" rx="13" fill="#18334c" />
        <path d="M-11 -16v7m22 -7v7" stroke="#70fffc" strokeWidth="6" />
        <path d="M-4 -7q4 4 8 0" fill="none" stroke="#70fffc" strokeWidth="2" />
      </g>
    </defs>
  );
}

type Props = {
  map: string;
  steps: Step[];
  cursor: number;
  paint?: (i: number) => void;
};

export function Board({ map, steps, cursor, paint }: Props) {
  const current = steps[cursor],
    end = steps[steps.length - 1];
  return (
    <div className="rc-board">
      <svg
        viewBox="0 0 528 480"
        role="img"
        aria-label={
          "机器人在第" +
          (Math.floor(current.at / size) + 1) +
          "行，第" +
          ((current.at % size) + 1) +
          "列"
        }
      >
        <Toys />
        {[...map].map((tile, i) =>
          tile !== "#" ? (
            <use key={i} href="#rc-tile" x={x(i)} y={y(i)} />
          ) : paint ? (
            <rect
              key={i}
              x={x(i) - 42}
              y={y(i) - 34}
              width="84"
              height="68"
              rx="13"
              fill="#ffffff30"
              stroke="#ffffffaa"
              strokeWidth="3"
              strokeDasharray="5 6"
            />
          ) : i === 20 ? (
            <use key={i} href="#rc-sail" x={x(i)} y={y(i)} />
          ) : (
            ![1, 3, 9, 15, 21, 23].includes(i) && (
              <use
                key={i}
                href="#rc-bush"
                transform={
                  "translate(" +
                  point(i) +
                  ") scale(" +
                  (i % 3 === 0 ? 0.75 : 1) +
                  ")"
                }
              />
            )
          ),
        )}
        {!paint && steps.length > 1 && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline
              points={steps.map((s) => point(s.at)).join(" ")}
              stroke="#1f687f"
              strokeWidth="7"
              strokeDasharray="6 13"
            />
            <polyline
              points={steps
                .slice(0, cursor + 1)
                .map((s) => point(s.at))
                .join(" ")}
              stroke="#14b484"
              strokeWidth="9"
            />
            <circle
              cx={x(end.at)}
              cy={y(end.at)}
              r="14"
              fill="#fff"
              stroke={end.blocked ? "#db603a" : "#287491"}
              strokeWidth="6"
            />
          </g>
        )}
        {[...map].map((tile, i) => {
          const kind =
            tile === "*" && !(current.stars & (1 << i))
              ? "star-token"
              : tile === "F"
                ? "flag"
                : tile === "^"
                  ? "spring"
                  : "";
          return kind && <use key={i} x={x(i)} y={y(i)} href={"#rc-" + kind} />;
        })}
        <g
          className="rc-flight"
          style={{
            transform:
              "translate(" + x(current.at) + "px," + y(current.at) + "px)",
          }}
        >
          <g
            key={cursor}
            className={
              current.done
                ? "rc-cheer"
                : current.blocked
                  ? "rc-wobble"
                  : cursor
                    ? "rc-hop"
                    : ""
            }
          >
            <use href="#rc-bot" />
            {current.done && (
              <path
                fill="#ffd454"
                stroke="#e99818"
                strokeWidth="2.5"
                strokeLinejoin="round"
                d="M-12 -35L-17 -55L-6 -47L0 -61L6 -47L17 -55L12 -35Z"
              />
            )}
          </g>
        </g>
      </svg>
      {paint &&
        [...map].map((tile, i) => (
          <button
            key={i}
            aria-label={
              "第" +
              (Math.floor(i / size) + 1) +
              "行第" +
              ((i % size) + 1) +
              "列 " +
              tileNames[tile]
            }
            style={{
              left: ((x(i) - 48) / 528) * 100 + "%",
              top: ((y(i) - 41) / 480) * 100 + "%",
            }}
            onClick={() => paint(i)}
          />
        ))}
    </div>
  );
}
