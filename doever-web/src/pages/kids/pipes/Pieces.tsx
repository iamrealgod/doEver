import { directions, flower, cloud } from "./engine";

function RainbowCloud() {
  return (
    <g strokeLinecap="round">
      <path
        d="M9 55Q-3 34 19 29Q28 3 52 17Q71 16 74 35Q94 42 81 60L69 68H21Z"
        fill="#fffdf9"
        stroke="#337992"
        strokeWidth="4"
      />
      <path d="M12 52Q34 67 82 50Q82 60 67 65H21Q12 60 12 52" fill="#c5edfa" />
      <path
        d="M27 37v6m30 -6v6m-22 4q6 8 13 0"
        stroke="#244358"
        fill="none"
        strokeWidth="4"
      />
      <path d="M18 48h6m35 0h6" stroke="#ff987a" strokeWidth="5" />
      <path
        d="M22 71q-13 16 0 17q13 -1 0 -17M42 76q-13 16 0 17q13 -1 0 -17M62 71q-13 16 0 17q13 -1 0 -17"
        fill="#1aa7ec"
        stroke="#fff"
        strokeWidth="2"
      />
    </g>
  );
}
function Pot({ wet, index }: { wet: boolean; index: number }) {
  return (
    <g>
      <path
        d="M50 67V36M50 59Q18 60 20 42Q47 40 50 59M50 59Q82 60 80 42Q55 40 50 59"
        stroke="#196044"
        fill="#85cf29"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M27 63h46l-6 23q-17 6 -34 0Z"
        fill="#e57941"
        stroke="#953d24"
        strokeWidth="4"
      />
      <path
        d="M35 66l4 15"
        stroke="#ffb777"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <rect
        x="22"
        y="57"
        width="56"
        height="13"
        rx="5"
        fill="#ffac4b"
        stroke="#953d24"
        strokeWidth="3"
      />
      {wet ? (
        <g className="wp-bloom">
          <g transform="translate(50 31)" strokeWidth="3">
            {Array.from({ length: 7 }, (_, n) => (
              <ellipse
                key={n}
                rx="12"
                ry="15"
                cy="-17"
                fill={
                  ["#fff8d9", "#ff7388", "#c7a6ff", "#fff8d9", "#ff9e4a"][
                    index % 5
                  ]
                }
                transform={"rotate(" + (n * 360) / 7 + ")"}
              />
            ))}
            <circle r="16" fill="#ffdb47" stroke="#d87017" />
            <path
              d="M-7 -4v4m14 -4v4M-4 4q4 5 8 0"
              fill="none"
              stroke="#5c3614"
              strokeLinecap="round"
            />
          </g>
        </g>
      ) : (
        <g>
          <path
            d="M50 4Q82 36 50 42Q18 36 50 4Z"
            stroke="#b44057"
            fill="#ff8295"
            strokeWidth="3"
          />
          <path
            d="M50 42Q30 38 30 24Q45 27 50 35Q56 25 71 24Q68 40 50 42Z"
            fill="#4aaf4e"
            stroke="#196044"
            strokeWidth="3"
          />
        </g>
      )}
    </g>
  );
}
const arms = ["M50 50V-1", "M50 50H101", "M50 50V101", "M50 50H-1"];
const bends: Record<number, string> = {
  3: "M50 -1V18Q50 50 82 50H101",
  6: "M101 50H82Q50 50 50 82V101",
  12: "M50 101V82Q50 50 18 50H-1",
  9: "M-1 50H18Q50 50 50 18V-1",
};
export function Piece({
  mask,
  index,
  depth,
  leaks,
}: {
  mask: number;
  index: number;
  depth: number;
  leaks: number;
}) {
  const d = bends[mask] ?? arms.filter((_, i) => directions[i] & mask).join("");
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      style={{ animationDelay: Math.max(0, depth) * 55 + "ms" }}
    >
      <g fill="none">
        <path
          d={d}
          stroke="#245342"
          strokeWidth="48"
          transform="translate(0 3)"
        />
        <path d={d} stroke="#234b58" strokeWidth="48" />
        <path d={d} stroke="#ffcf77" strokeWidth="41" />
        <path d={d} stroke="#fff3c0" strokeWidth="33" />
        <path d={d} stroke="#718289" strokeWidth="25" />
        <path d={d} stroke="#9eb3b2" strokeWidth="18" />
        {depth >= 0 && (
          <g className="wp-water">
            <path d={d} stroke="#028cd6" strokeWidth="25" />
            <path d={d} stroke="#28cfff" strokeWidth="19" />
            <path
              d={d}
              stroke="#bdf7ff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="4 17"
              transform="translate(-3 -3)"
            />
          </g>
        )}
      </g>
      {directions.map((port, i) =>
        port & mask ? (
          <g key={port} transform={"rotate(" + i * 90 + " 50 50)"}>
            <g fill="#ec9747" stroke="#964725" strokeWidth="3">
              <path d="M20 3h17v12H20ZM63 3h17v12H63Z" />
              <path stroke="#ffe6a1" d="M22 7h12m32 0h12" />
            </g>
            {leaks & port ? (
              <g className="wp-leak">
                <path
                  d="M50 -24C57 -16 69 -5 57 4C45 13 34 -2 41 -11Z"
                  fill="#17b7ff"
                  stroke="white"
                  strokeWidth="3"
                />
                <path
                  d="M44 -12l-1 5"
                  stroke="#fff"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>
            ) : null}
          </g>
        ) : null,
      )}
      {index === cloud ? (
        <RainbowCloud />
      ) : flower(mask) ? (
        <Pot wet={depth >= 0} index={index} />
      ) : null}
    </svg>
  );
}
export function Clover({ at }: { at: number }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {at % 5 === 0 ? (
        <g transform="translate(50 52)">
          <path
            fill="#47974a"
            d="M0 10Q-26 12 -24 -4Q-4 -5 0 10M0 10Q26 12 24 -4Q4 -5 0 10"
          />
          {Array.from({ length: 5 }, (_, i) => (
            <ellipse
              key={i}
              rx="5"
              ry="8"
              cy="-9"
              fill="#ffffda"
              transform={"translate(0 -6) rotate(" + 72 * i + ")"}
            />
          ))}
          <circle cy="-6" r="5" fill="#ffbf2f" />
        </g>
      ) : (
        <path
          transform={
            "translate(" +
            (((at * 29) % 34) - 17) +
            " " +
            (((at * 11) % 36) - 18) +
            ")"
          }
          d="M38 55l-7 -8m15 7l6 -18m3 21l7 -6"
          stroke="#6bad3e"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
