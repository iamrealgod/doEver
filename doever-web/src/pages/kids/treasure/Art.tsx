import type { ReactNode } from "react";
import type { Word } from "./game";

const ink = "#412f46",
  pearl = "#fff9df",
  gold = "#ffbf32",
  coral = "#ff5943",
  mint = "#19cba9";
const both = (draw: ReactNode) =>
  [1, -1].map((d) => (
    <g key={d} transform={d === 1 ? "" : "translate(100) scale(-1 1)"}>
      {draw}
    </g>
  ));
function Eye({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return (
    <g stroke="none">
      <circle cx={x} cy={y} r={r} fill={ink} />
      <circle cx={x - 0.24 * r} cy={y - r * 0.33} r={r / 3.4} fill="#fff" />
    </g>
  );
}
function Face({
  x = 50,
  y = 50,
  dist = 13,
}: {
  x?: number;
  y?: number;
  dist?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Eye x={-dist} y={0} />
      <Eye x={dist} y={0} />
      <path d="M-4 5q4 6 8 0" fill="none" strokeWidth="2.6" />
      <path
        d={`M${-dist - 6} 6h5m${dist * 2 + 2} 0h5`}
        stroke="#fa9380"
        strokeWidth="4"
      />
    </g>
  );
}
const drawings: Record<Word, ReactNode> = {
  crab: (
    <>
      {both(
        <>
          <path
            d="M39 53Q16 63 16 35M26 60 14 63 10 69M31 68 21 72 20 79M39 71 32 78 33 84"
            fill="none"
            strokeWidth="7"
          />
          <path
            d="M39 53Q16 63 16 35M26 60 14 63 10 69M31 68 21 72 20 79M39 71 32 78 33 84"
            fill="none"
            stroke={coral}
            strokeWidth="3"
          />
          <path d="M9 17C-7 37 14 55 27 36Q35 25 19 16L17 30Z" fill={coral} />
        </>,
      )}
      <rect x="20" y="39" width="60" height="38" rx="20" fill={coral} />
      <path d="M28 63Q48 74 72 63Q52 86 28 63" fill="#ffad50" stroke="none" />
      {both(
        <>
          <circle cx="38" cy="37" r="11" fill={pearl} />
          <Eye x={39} y={37} r={6} />
        </>,
      )}
      <path d="M45 55Q50 62 55 55" fill="none" />
      <path d="M31 54h5M64 54h5" stroke="#ffb498" strokeWidth="5" />
    </>
  ),
  kite: (
    <>
      <path d="M58 61Q88 85 51 84Q23 82 17 96" fill="none" />
      <path d="m15 26 34-22 34 22-22 43Z" fill={gold} />
      <path d="m15 26 40 5-6-27ZM83 26 55 31l6 38Z" fill={coral} />
      <path d="M55 31 15 26M55 31 61 69" />
      <path d="m57 77 9 6-9 9Zm19 0-10 6 10 7Z" fill={mint} />
      <path d="m37 77 6 9-4 9Zm-12 4 18 5-12 8Z" fill="#fc6889" />
    </>
  ),
  boat: (
    <>
      <path d="M49 10V74" strokeWidth="5" />
      <path d="M50 5 73 9 50 16Z" fill={coral} />
      <path d="M43 18 11 62H43Z" fill={gold} />
      <path d="M56 21Q80 34 87 62H56Z" fill={pearl} />
      <path d="M56 40Q78 42 77 41L83 51H56Z" fill={coral} stroke="none" />
      <path d="M4 69H96L83 88H20Z" fill="#00739d" />
      <path d="M8 75H91" stroke={pearl} />
      <path
        d="M9 88q10 7 20 0t21 0 21 0 20 0"
        fill="none"
        stroke={pearl}
        strokeWidth="7"
      />
    </>
  ),
  shell: (
    <g transform="rotate(-19 50 50)">
      <path d="M26 70Q13 96 49 84Q90 96 74 70" fill="#f0849d" />
      <path
        d="M49 83Q-4 60 6 40Q7 26 20 27Q22 11 37 16Q49 2 62 16Q79 10 80 28Q96 25 94 43Q92 64 49 83"
        fill="#ff99ae"
      />
      <path
        d="M19 30L42 69M37 20 47 68M62 20 53 68M81 30 58 69"
        fill="none"
        stroke="#d04674"
        strokeWidth="5"
      />
      <path d="M46 25Q50 20 54 25M28 31 33 29" stroke={pearl} strokeWidth="6" />
    </g>
  ),
  ball: (
    <g transform="rotate(-22 50 50)">
      <circle cx="50" cy="50" r="46" fill={pearl} />
      <path
        d="M41 32Q57 6 75 13Q92 26 96 47Q73 25 41 32M41 32Q54 77 42 95Q19 91 11 74Q34 70 41 32"
        fill="#ff6545"
        stroke="none"
      />
      <path
        d="M42 32Q92 50 80 84Q89 76 94 62Q86 38 42 32M42 32Q22 12 7 34Q2 48 6 63Q17 29 42 32"
        fill="#39c7ec"
        stroke="none"
      />
      <ellipse cx="41" cy="32" rx="13" ry="12" fill={gold} />
      <path d="M61 19Q74 19 78 26" fill="none" stroke="white" strokeWidth="5" />
    </g>
  ),
  sun: (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <path
          d="M50 3V10"
          key={i}
          transform={`rotate(${i * 30} 50 50)`}
          stroke="#fff7be"
          strokeWidth="6"
        />
      ))}
      <circle
        cx="50"
        cy="50"
        r="32"
        stroke="#fff8c5"
        strokeWidth="5"
        fill="#ffcf30"
      />
      <Face y={48} />
    </>
  ),
  bucket: (
    <g transform="rotate(9 50 50)">
      <path
        d="M59 42 69 19 67 10Q65 2 77 4L86 8Q92 11 84 20L77 22 68 45"
        fill={gold}
      />
      <path d="M18 40Q24 21 39 27Q56 13 67 30Q78 26 83 40" fill="#ffdf94" />
      <path d="M14 42 24 87Q47 97 76 87L85 42" fill="#ec4744" />
      <rect x="10" y="36" width="80" height="13" rx="6" fill="#ff7a53" />
      <path d="M16 49Q47 96 84 49" fill="none" stroke={ink} strokeWidth="9" />
      <path d="M16 49Q47 96 84 49" fill="none" stroke={gold} strokeWidth="4" />
      <path d="M30 75 32 82" stroke={pearl} strokeWidth="5" />
    </g>
  ),
  fish: (
    <g transform="rotate(-12 50 50)">
      <path
        d="M33 40Q39 6 56 24L65 35M34 63Q39 90 56 78L64 68M72 51Q95 16 91 47Q101 86 72 56"
        fill={gold}
      />
      <ellipse cx="42" cy="51" rx="36" ry="23" fill="#ff9137" />
      <path d="M32 32Q45 50 33 71L43 74Q57 51 44 29Z" fill={pearl} />
      <path d="M52 54Q70 36 65 58Q60 65 52 54" fill={gold} />
      <Eye x={24} y={48} r={5} />
      <path d="M9 55Q16 60 20 54" fill="none" />
    </g>
  ),
  bird: (
    <>
      <path d="M64 60L91 44Q99 48 84 60Q103 66 73 72" fill={mint} />
      <path d="M56 53C69-4 102 8 85 25Q98 28 80 43L69 55" fill="#1270c0" />
      <path
        d="M10 43C17 17 49 18 57 42L80 62Q56 91 24 74Q12 68 10 43"
        fill="#39aef4"
      />
      <path d="M18 59Q35 38 64 73Q25 89 18 59" fill={pearl} stroke="none" />
      <path d="M18 42 3 49 17 54Z" fill={gold} />
      <path d="M47 47Q95 6 83 35Q97 41 79 47Q81 64 54 59" fill="#6ae8f9" />
      <Eye x={29} y={41} />
    </>
  ),
  starfish: (
    <g transform="rotate(18 50 50)">
      <path
        d="M44 11Q51-3 57 13L66 36 92 38Q103 40 90 50L70 65 78 86Q81 98 68 91L49 78 29 91Q17 98 21 85L29 63 9 49Q0 40 12 38L36 35Z"
        fill="#ff8226"
      />
      <path
        d="M51 20V27M74 45 81 44M19 44 26 45M32 79 37 72M63 72 67 78"
        stroke={pearl}
        strokeWidth="5"
      />
      <Face y={53} dist={10} />
    </g>
  ),

  apple: (
    <>
      <path d="M49 29Q47 14 56 5" fill="none" stroke={ink} strokeWidth="7" />
      <path d="M49 26Q47 2 19 8Q26 28 49 26" fill="#8acb28" />
      <path
        d="M49 29Q85 12 90 44C96 65 75 107 49 90C19 106-4 46 18 29Q28 20 49 29"
        fill={coral}
      />
      <path d="M26 51Q26 41 33 41" fill="none" stroke={pearl} strokeWidth="7" />
      <Face y={62} />
    </>
  ),
  rabbit: (
    <>
      {both(<path d="M43 49C14 37 27-22 42 14L48 39" fill={pearl} />)}
      {both(<path d="M34 17 39 34" stroke="#ff978a" strokeWidth="5" />)}
      <circle cx="81" cy="80" r="11" fill={pearl} />
      <ellipse cx="50" cy="75" rx="24" ry="20" fill={pearl} />
      <ellipse cx="50" cy="54" rx="33" ry="23" fill={pearl} />
      {both(
        <>
          <ellipse cx="36" cy="87" rx="11" ry="8" fill={pearl} />
          <Eye x={37} y={51} r={5} />
        </>,
      )}
      <path d="M45 56h10l-5 4Z" fill="#d76a64" />
      <path d="M41 60q5 6 9 0 4 6 9 0" fill="none" />
      <path d="M23 59h7M70 59h7" stroke="#ff978a" strokeWidth="5" />
    </>
  ),
  cake: (
    <>
      <ellipse cx="50" cy="78" rx="47" ry="13" fill="#8fdefa" />
      <path d="M13 76V40L69 28 85 34V73Q58 84 13 76Z" fill="#ffcc6b" />
      <path d="M13 59H85" stroke="#c32e65" strokeWidth="9" />
      <path d="M13 63H85" stroke={pearl} strokeWidth="8" />
      <path
        d="M13 40Q45 29 60 23Q74 23 85 34V46Q82 57 74 45Q68 42 67 49Q64 62 56 49H44Q40 63 34 50L13 51Z"
        fill="#ffeaed"
      />
      <path d="M62 26Q60 12 75 5" fill="none" />
      <circle cx="59" cy="25" r="11" fill="#ff3457" />
      <circle cx="56" cy="21" r="3" fill={pearl} stroke="none" />
    </>
  ),
  butterfly: (
    <g transform="rotate(17 50 50)">
      {both(
        <>
          <path d="M50 52C1-31-11 49 24 55C-9 87 40 98 50 65Z" fill="#9552ce" />
          <path
            d="M50 52Q7 51 16 27Q31 29 50 52"
            stroke="none"
            fill="#fda1fb"
          />
          <circle cx="30" cy="69" r="8" fill={gold} />
          <circle cx="16" cy="20" r="4" fill={pearl} />
          <path d="M50 44Q49 13 37 14" fill="none" />
        </>,
      )}
      <rect x="45" y="36" width="10" height="40" rx="5" fill={ink} />
    </g>
  ),
  basket: (
    <>
      <path d="M22 44C15 1 84-1 78 44" fill="none" strokeWidth="13" />
      <path
        d="M22 44C15 1 84-1 78 44"
        fill="none"
        stroke={gold}
        strokeWidth="7"
      />
      <path d="M9 41 19 88Q47 95 81 88L91 41Z" fill="#f39e36" />
      <path
        d="M26 46 31 86M41 43 44 87M59 44 57 87M75 44 69 86"
        stroke="#ffe198"
        strokeWidth="7"
      />
      <path d="M17 63H83M19 78H81" stroke="#bc5b1f" strokeWidth="3" />
      <rect x="5" y="36" width="90" height="14" rx="6" fill={gold} />
      <path d="M38 41H80L59 68Z" fill={coral} />
      <path d="M48 48H68L59 59Z" fill={pearl} stroke="none" />
    </>
  ),
  bee: (
    <g transform="rotate(-14 50 50)">
      <path d="M64 41Q65-1 45 11Q38 18 49 36C23 11 5 46 43 47" fill="#d4fbff" />
      <path d="m79 50 18 7-16 9" fill={ink} />
      <ellipse cx="47" cy="57" rx="37" ry="24" fill={gold} />
      <path
        d="M48 36Q65 58 48 79M64 39Q79 56 64 76"
        fill="none"
        strokeWidth="8"
      />
      <Eye x={25} y={53} />
      <path d="M21 62Q30 68 34 61" fill="none" />
    </g>
  ),
  carrot: (
    <>
      <path
        d="M58 34C48 7 67-8 69 22C83-9 99 10 76 29C103 14 106 38 71 43Z"
        fill="#4eb23b"
      />
      <path d="M47 31C69 24 81 48 69 62C-12 126-5 86 47 31Z" fill="#ff8822" />
      <path d="M41 41 54 51M29 59 37 64M53 70 47 62" stroke="#c55119" />
      <path d="M56 39 61 42" stroke={pearl} strokeWidth="6" />
    </>
  ),
  milk: (
    <>
      <path d="M23 23V6H57V22L76 37V89L56 95H23Z" fill={pearl} />
      <path d="M23 8H58V19H23Z" fill="#41bcff" />
      <path d="M55 22 75 37V89L55 95Z" fill="#bceaff" />
      <path d="M23 42H75M25 81H73" stroke="#41bcff" strokeWidth="8" />
      <path d="M40 51Q22 74 40 74Q58 74 40 51" fill="#41bcff" stroke="none" />
    </>
  ),
  snail: (
    <>
      <path d="M68 56V29M83 56 89 30" strokeWidth="5" />
      <path
        d="M10 75Q4 76 5 67Q46 73 56 56Q71 27 89 49Q101 91 10 75"
        fill="#a2d938"
      />

      {[68, 89].map((x) => (
        <g key={x}>
          <circle cx={x} cy="26" r="9" fill={pearl} />
          <Eye x={x + 2} y={26} />
        </g>
      ))}
      <circle cx="36" cy="43" r="26" fill="#ff9064" />
      <path d="M24 66Q55 62 52 44C48 17 16 29 26 48Q34 57 40 45" fill="none" />
      <path d="M72 53Q77 58 82 53" fill="none" />
    </>
  ),
  flower: (
    <>
      <path
        d="M50 42V92Q22 92 16 68Q35 64 49 87Q63 62 84 68Q77 92 50 92"
        fill="#89bf32"
      />
      <path d="M50 40V92" stroke="#51983a" strokeWidth="6" />
      {Array.from({ length: 6 }, (_, i) => (
        <ellipse
          key={i}
          cx="50"
          cy="19"
          rx="13"
          ry="16"
          transform={`rotate(${i * 60} 50 39)`}
          fill="#fffafa"
        />
      ))}
      <circle cx="50" cy="39" r="19" fill={gold} />
      <Face y={36} dist={9} />
    </>
  ),

  moon: (
    <>
      <path
        d="M50 7A43 43 0 1 0 94 59Q30 78 50 7"
        fill="#ffe876"
        stroke="#fff8d0"
        strokeWidth="5"
      />
      <path d="M20 41Q23 54 32 45M37 55Q39 62 45 59" fill="none" />
      <path d="M20 57 26 61" stroke="#ff9752" strokeWidth="7" />
    </>
  ),
  tent: (
    <>
      <path d="M29 21 72 26 96 77 54 86 4 81Z" fill="#fc8132" />
      <path d="M30 20 58 86 3 81Z" fill={gold} />
      <path d="M30 37 51 85 15 82Z" fill="#5b364a" />
      <path d="M22 8 30 22 37 7" fill="none" strokeWidth="5" />
      <path d="M50 24 75 81M55 25 80 80" stroke={pearl} />
      <path d="M21 73 30 38 30 71Z" fill="#c3431b" />
    </>
  ),
  owl: (
    <>
      <path
        d="M21 34 17 9 41 22H59L84 9 79 32C96 57 81 90 50 90S4 57 21 34"
        fill="#9e572c"
      />
      <ellipse cx="50" cy="63" rx="22" ry="24" fill="#ffdf9b" />
      {both(
        <>
          <path d="M21 47Q8 56 13 75Q29 68 30 53" fill="#804027" />
          <circle cx="33" cy="43" r="18" fill={pearl} />
          <Eye x={36} y={44} r={10} />
          <path d="M26 86H41" stroke={gold} strokeWidth="6" />
          <path d="M34 68 38 72 42 68" stroke="#ab673b" fill="none" />
        </>,
      )}
      <path d="M43 53H57L50 62Z" fill={gold} />
    </>
  ),
  fire: (
    <>
      <ellipse
        cx="50"
        cy="81"
        rx="47"
        ry="15"
        fill="#ff713d"
        stroke="none"
        opacity=".5"
      />
      {both(
        <>
          <path d="M11 78 80 62 84 73 18 91Z" fill="#ac602d" />
          <ellipse cx="16" cy="84" rx="7" ry="7" fill="#edb470" />
        </>,
      )}
      <path
        d="M26 72Q9 51 26 28Q30 54 42 5Q67 22 66 39L73 23Q92 55 71 72Q50 84 26 72"
        fill={coral}
      />
      <path
        d="M37 74Q23 61 51 32Q54 55 63 47Q78 70 56 77"
        fill={gold}
        stroke="none"
      />
      <path d="M43 74 50 56 56 74" fill={pearl} stroke="none" />
    </>
  ),
  telescope: (
    <>
      <path d="M27 92 50 47 73 92M50 47V94" fill="none" strokeWidth="10" />
      <path
        d="M27 92 50 47 73 92M50 47V94"
        stroke="#d0924a"
        fill="none"
        strokeWidth="4"
      />
      <g transform="rotate(-27 50 37)">
        <rect x="4" y="31" width="35" height="15" rx="3" fill={gold} />
        <rect x="23" y="26" width="39" height="24" rx="3" fill="#69ccfb" />
        <rect x="47" y="21" width="40" height="34" rx="4" fill={gold} />
        <ellipse cx="86" cy="38" rx="9" ry="17" fill="#2675bb" />
        <path d="M86 28 84 34" stroke="white" />
      </g>
    </>
  ),
  rocket: (
    <g transform="rotate(37 50 50)">
      <path d="M39 66 48 97 61 66" fill={gold} />
      <path d="M38 39Q16 54 21 79L47 60H53L78 79Q84 54 62 39" fill={coral} />
      <path d="M37 69Q19 36 50 4Q80 33 63 69Z" fill={pearl} />
      <path d="M36 24Q41 12 50 4Q63 18 64 24Z" fill={coral} />
      <circle cx="50" cy="42" r="10" fill="#3cb6ff" />
      <path d="M42 75H58" stroke={coral} strokeWidth="6" />
    </g>
  ),
  fox: (
    <>
      <path d="M53 77Q75 73 79 38C99 53 104 102 53 86" fill="#ff7620" />
      <path d="M75 56 79 38 91 54 86 63 82 58 79 63Z" fill={pearl} />
      <ellipse cx="41" cy="71" rx="21" ry="23" fill="#ff7620" />
      <ellipse cx="41" cy="74" rx="10" ry="17" fill={pearl} stroke="none" />
      <path d="M7 51 15 8 33 25H49L67 8 75 51Q42 82 7 51" fill="#ff7620" />
      <path
        d="M11 51Q28 40 41 56Q56 39 71 51Q43 76 11 51"
        fill={pearl}
        stroke="none"
      />
      <path d="M37 55H45L41 59Z" />
      <Eye x={28} y={41} />
      <Eye x={54} y={41} />
    </>
  ),
  guitar: (
    <g transform="rotate(42 50 50)">
      <path d="M35 56C15 30 85 30 65 56C107 107-7 107 35 56" fill={gold} />
      <path d="M44 56V7H56V56" fill="#d88756" />
      <circle cx="50" cy="59" r="10" fill={ink} />
      <path d="M40 74H60" strokeWidth="5" />
      <path d="M48 16V73M52 16V73" strokeWidth="2" stroke={pearl} />
      <rect x="40" y="3" width="20" height="16" rx="2" fill="#b85131" />
    </g>
  ),
  mug: (
    <>
      <rect
        x="61"
        y="45"
        width="35"
        height="32"
        rx="16"
        fill="none"
        strokeWidth="13"
      />
      <rect
        x="61"
        y="45"
        width="35"
        height="32"
        rx="16"
        fill="none"
        strokeWidth="7"
        stroke={mint}
      />
      <path d="M9 36H70V76Q67 94 39 94Q12 94 9 76Z" fill={mint} />
      <ellipse cx="39" cy="36" rx="30" ry="8" fill="#6b4038" />
      <path
        d="M32 24Q24 20 31 15T28 6M51 21Q42 18 50 12"
        fill="none"
        stroke={pearl}
        strokeWidth="5"
      />
      <path
        d="M39 57C19 43 18 68 39 78C61 67 58 43 39 57"
        fill={pearl}
        stroke="none"
      />
    </>
  ),
  bat: (
    <g transform="rotate(13 50 50)">
      {both(
        <path
          d="M44 53Q21 14 4 31Q19 46 13 58Q34 54 32 68L47 75Z"
          fill="#9073cb"
        />,
      )}
      <path
        d="M31 49V26L46 39H54L69 26V49Q79 73 50 78Q20 74 31 49"
        fill="#c3afea"
      />
      <Face y={56} dist={10} />
    </g>
  ),
};

export function ObjectArt({ word }: { word: Word }) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      stroke={ink}
      strokeWidth="3.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={ink}
    >
      {drawings[word]}
    </svg>
  );
}

export function Guide() {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      stroke={ink}
      strokeWidth="3"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M19 69 6 82 16 84 12 95 37 85H73L79 67Z" fill={coral} />
      <path d="M18 71Q3 17 50 16Q92 14 85 72Q59 96 18 71" fill="#b66137" />
      <ellipse cx="50" cy="65" rx="27" ry="15" fill={pearl} stroke="none" />
      {both(
        <>
          <circle cx="35" cy="46" r="16" fill={pearl} />
          <Eye x={36} y={48} r={8} />
          <path d="M11 61Q25 57 32 78Q7 81 11 61" fill="#e6934a" />
        </>,
      )}
      <path d="M42 57H58L50 66Z" fill={gold} />
      <g transform="rotate(-8 50 22)">
        <path d="M20 23Q21 4 50 4Q77 4 80 23" fill={gold} />
        <rect x="20" y="17" width="60" height="9" rx="3" fill={mint} />
        <rect x="9" y="23" width="82" height="8" rx="4" fill="#ffd544" />
      </g>
    </svg>
  );
}
