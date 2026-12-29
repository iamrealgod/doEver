import { Face, coral, gold, mint, pearl } from "./ArtKit";

const lime = "#a6e448",
  leaf = "#44ba59",
  yellow = "#ffe853",
  berry = "#f93858";

function Shine({ d }: { d: string }) {
  return <path d={d} fill="none" stroke={pearl} strokeWidth="4.5" />;
}

function Plate() {
  return (
    <>
      <ellipse cx="50" cy="74" rx="46" ry="17" fill="#79dfea" />
      <ellipse cx="50" cy="69" rx="46" ry="16" fill={pearl} />
      <ellipse cx="50" cy="69" rx="33" ry="9" fill="#ffcd94" stroke="none" />
    </>
  );
}

export const foodDrawings = {
  banana: (
    <>
      <path
        d="M65 10 76 6 80 20C112 72 55 108 7 70L8 61Q66 67 68 24Z"
        fill={yellow}
      />
      <path
        d="M11 70Q74 83 79 32C92 71 55 101 11 70"
        fill={gold}
        stroke="none"
      />
      <path d="M14 69Q68 82 79 42" fill="none" stroke="#bd7625" />
      <path
        d="M64 9 76 5 78 13 66 17ZM10 62 15 63 12 73 6 69Z"
        fill="#985137"
      />
      <Shine d="M62 55Q71 46 72 33" />
    </>
  ),
  orange: (
    <>
      <circle cx="50" cy="56" r="39" fill="#ff971b" />
      <path
        d="M20 78Q69 100 87 49C95 90 44 110 20 78"
        stroke="none"
        fill="#fb6a16"
      />
      <path d="M49 24Q55 2 84 7Q78 27 49 24Z" fill={leaf} />
      <path d="M49 24 43 11" strokeWidth="5" />
      <Shine d="M23 48Q26 38 35 34" />
      <Face y={59} />
      <path d="M68 77h.2m7-6h.2m-2 10h.2" stroke="#bc581e" strokeWidth="4" />
    </>
  ),
  pear: (
    <g transform="rotate(10 50 50)">
      <path
        d="M50 26Q47 12 59 5"
        stroke="#723d27"
        strokeWidth="6"
        fill="none"
      />
      <path d="M50 23Q22 26 18 7Q44 2 50 23Z" fill={leaf} />
      <path
        d="M50 21C28 21 38 37 23 51C2 75 25 95 50 94C77 95 97 74 77 51C62 37 72 21 50 21Z"
        fill={lime}
      />
      <path
        d="M20 76Q60 98 79 57C95 87 43 109 20 76"
        fill="#77be31"
        stroke="none"
      />
      <Shine d="M28 61Q42 49 42 39" />
      <Face y={65} />
    </g>
  ),
  grapes: (
    <g transform="rotate(12 50 50)">
      <path d="M48 30Q49 11 63 5" fill="none" strokeWidth="6" />
      <path
        d="M53 21Q62 7 78 9L75 14 91 20 83 23 85 32Q63 38 53 21Z"
        fill={lime}
      />
      {[
        [51, 82],
        [39, 64],
        [64, 63],
        [50, 45],
        [25, 44],
        [74, 43],
        [38, 27],
        [61, 29],
        [48, 54],
      ].map(([x, y], i) => (
        <g transform={`translate(${x} ${y})`} key={i}>
          <circle r="14" fill={i % 3 ? "#ac6be8" : "#8448cc"} />
          <Shine d="M-7-4 -4-7" />
        </g>
      ))}
    </g>
  ),
  strawberry: (
    <g transform="rotate(14 50 50)">
      <path
        d="M50 26C94 8 101 58 64 88Q50 101 36 88C-1 58 6 8 50 26Z"
        fill={berry}
      />
      <path
        d="M50 23 54 6M50 24Q64 11 81 18L65 26 76 36 57 33 49 44 41 33 24 36 35 26 19 18Q36 12 50 24Z"
        fill={leaf}
      />
      <path
        d="M26 45v3m13 3v3m23-3v3m12-9v3M33 62v3m17-3v3m17-3v3M43 76v3m14-3v3"
        stroke={yellow}
        strokeWidth="4"
        fill="none"
      />
    </g>
  ),
  watermelon: (
    <g transform="rotate(-13 50 50)">
      <path d="M4 26H96C96 108 4 108 4 26Z" fill={leaf} />
      <path d="M9 27H91C91 96 9 96 9 27Z" fill={pearl} stroke="none" />
      <path d="M9 27H91C87 86 13 86 9 27" fill={berry} stroke="none" />
      <path
        d="M6 26H94M23 39l2 4m12 9 1 4m12-16v5m13 7-1 4m15-17-2 4"
        strokeWidth="4.5"
      />
    </g>
  ),
  peach: (
    <>
      <path d="M47 34Q19 35 9 8Q42 5 47 34Z" fill={leaf} />
      <path d="M43 34Q60 2 91 16Q78 38 43 34Z" fill={lime} />
      <path d="M48 32C4 8-13 75 53 93C115 71 96 10 48 32Z" fill="#ff9c99" />
      <path d="M48 32C72 45 67 73 53 93" fill="none" stroke="#da4d54" />
      <path
        d="M15 57Q26 83 54 84Q73 80 88 55Q84 79 53 91Q26 84 15 57"
        fill="#fb687c"
        stroke="none"
      />
      <Shine d="M22 49Q23 40 34 38" />
    </>
  ),
  pineapple: (
    <g transform="rotate(9 50 50)">
      <path
        d="M38 41 16 20Q29 18 37 26L32 8 45 17 50 3 59 20 71 8 65 27Q78 19 85 20L61 42Z"
        fill={leaf}
      />
      <path d="M43 39 37 25 49 35 58 22 56 39" fill={lime} />
      <rect x="20" y="32" width="60" height="63" rx="26" fill={gold} />
      <path
        d="M38 38 75 75M25 52 62 89M24 73 41 90M62 38 25 75M75 52 38 89M76 73 59 90M56 36 76 56M24 56 44 36"
        fill="none"
        stroke="#d68116"
      />
      <Face y={60} />
    </g>
  ),
  lemon: (
    <g transform="rotate(-27 50 50)">
      <path d="M65 28Q71 4 94 22Q81 38 65 28Z" fill={leaf} />
      <path
        d="M14 42C29 13 73 16 86 42C98 40 98 59 86 59C69 89 28 88 14 59C2 60 2 40 14 42Z"
        fill={yellow}
      />
      <path
        d="M22 65Q59 84 82 46Q84 64 66 72Q41 85 22 65Z"
        fill={gold}
        stroke="none"
      />
      <Shine d="M30 41Q38 32 51 32" />
      <path d="M57 62h.1m7-5h.1m4-7h.1" stroke="#da941d" strokeWidth="4" />
    </g>
  ),
  cherry: (
    <>
      <path d="M26 62Q57 39 59 8Q56 42 74 63" fill="none" strokeWidth="5" />
      <path d="M57 15Q34 2 10 22Q31 42 57 15Z" fill={leaf} />
      {[
        [29, 67],
        [70, 71],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M0-17C-27-28-31 16-5 21C25 26 33-28 0-17Z" fill={berry} />
          <Shine d="M-13-3q1-6 6-6" />
        </g>
      ))}
    </>
  ),
  tomato: (
    <>
      <path d="M50 26C102 5 113 92 50 92C-13 92-2 5 50 26Z" fill={coral} />
      <path
        d="M14 66Q68 99 91 47C96 89 35 107 14 66"
        fill="#df3041"
        stroke="none"
      />
      <path
        d="M45 21 46 7 54 8 54 21 76 14 65 26 83 33 60 34 51 47 42 34 18 33 37 25 26 15Z"
        fill={leaf}
      />
      <Shine d="M20 51Q20 45 26 42" />
      <Face y={58} />
    </>
  ),
  potato: (
    <g transform="rotate(-27 50 50)">
      <path
        d="M88 34C79 14 54 29 30 23C3 17-6 72 29 75C66 78 110 87 88 34Z"
        fill="#eaa454"
      />
      <path
        d="M15 60Q45 75 85 60L92 51C98 86 62 76 29 73Q18 70 15 60"
        fill="#c57c3b"
        stroke="none"
      />
      <path
        d="M25 42h2m20 20h2m23-22h2M28 58h.1M65 67h1M52 40h1"
        fill="none"
        strokeWidth="5"
        stroke="#a65334"
      />
      <Shine d="M20 35Q25 30 35 32" />
    </g>
  ),
  corn: (
    <g transform="rotate(27 50 50)">
      <path d="M29 59C25-12 75-12 71 59L50 92Z" fill={yellow} />
      <path
        d="M40 18Q35 32 40 66M50 10V77M60 18Q65 32 60 66M38 21H62M35 31H65M33 42H67M33 53H67M34 63H66"
        stroke="#ec9a19"
        fill="none"
      />
      <path d="M43 79H57V95H43Z" fill={leaf} />
      <path d="M49 85Q17 77 19 34Q43 54 51 74" fill={leaf} />
      <path d="M44 84Q47 54 84 31Q76 79 44 84Z" fill={lime} />
      <path d="M56 74 68 57" stroke="#459736" />
    </g>
  ),
  cucumber: (
    <g transform="rotate(38 50 50)">
      <path
        d="M41 6C58 3 68 15 66 29Q62 45 69 71C74 99 31 108 31 73L28 27Q28 9 41 6Z"
        fill={leaf}
      />
      <path
        d="M50 14Q61 14 58 34Q57 46 62 71Q62 84 53 88Q57 76 53 54Q51 44 52 28Z"
        fill="#18824f"
        stroke="none"
      />
      <path d="M40 18Q33 36 42 80" fill="none" stroke={lime} strokeWidth="6" />
      <path
        d="M51 23v.1M41 38v.1M56 51v.1M48 68v.1M54 81v.1"
        strokeWidth="4.5"
        stroke="#185943"
      />
    </g>
  ),
  pumpkin: (
    <>
      <path d="M43 35Q44 16 54 8L64 14Q53 20 56 35Z" fill="#619a4b" />
      <path d="M46 31Q42 10 14 16Q23 38 46 31Z" fill={lime} />
      <rect x="5" y="31" width="90" height="54" rx="26" fill="#f26818" />
      <rect x="18" y="27" width="64" height="62" rx="27" fill="#ff8812" />
      <ellipse cx="50" cy="58" rx="17" ry="33" fill="#ffb323" />
      <Shine d="M42 45Q43 38 48 35" />
    </>
  ),
  onion: (
    <g transform="rotate(-10 50 50)">
      <path d="M47 85 38 93M51 85V96M55 85 64 92" fill="none" />
      <path
        d="M43 23 40 6 49 13 56 4 57 23C62 33 86 31 86 59C86 99 14 99 14 59C14 31 38 33 43 23Z"
        fill="#ce79ba"
      />
      <path
        d="M42 30C16 51 20 81 47 86C31 71 31 50 42 30M58 30C82 50 77 75 55 86C70 64 65 44 58 30"
        fill="#a64689"
        stroke="none"
      />
      <path
        d="M50 28Q41 56 51 82"
        fill="none"
        stroke="#f8c2de"
        strokeWidth="5"
      />
      <Shine d="M27 42 32 38" />
    </g>
  ),
  cabbage: (
    <>
      <circle cx="50" cy="46" r="35" fill={lime} />
      <path
        d="M28 30Q44 32 57 14M37 51Q59 44 61 24Q71 31 81 32"
        fill="none"
        stroke={pearl}
        strokeWidth="5"
      />
      <path
        d="M42 87Q2 85 8 55Q-2 39 16 35Q27 50 43 49C70 45 76 78 57 88Z"
        fill={leaf}
      />
      <path
        d="M55 86Q31 78 21 57M42 79 41 63M39 77 24 76"
        fill="none"
        stroke={lime}
        strokeWidth="4"
      />
      <path
        d="M34 87C52 48 73 65 83 34Q99 37 93 58Q99 70 83 76Q70 95 34 87Z"
        fill="#7bd145"
      />
      <path
        d="M43 86Q72 74 83 54M61 76 76 76"
        fill="none"
        stroke="#eaff96"
        strokeWidth="4"
      />
    </>
  ),
  broccoli: (
    <g transform="rotate(13 50 50)">
      <path
        d="M38 89 39 68 17 47 27 36 43 51 44 32H58L59 51 74 36 84 45 62 69 63 89Q51 96 38 89Z"
        fill={lime}
      />
      <path d="M49 82 50 68" stroke="#69b73e" strokeWidth="5" />
      <path
        d="M25 56C-3 58 0 22 21 24C23 5 42 4 50 15C59 2 83 11 81 25C100 24 100 59 76 56Q66 63 57 55Q36 67 25 56Z"
        fill="#22ac55"
      />
      <path
        d="M28 35Q28 26 39 26Q40 16 51 20Q62 15 65 27Q75 28 73 37M24 54Q19 42 33 40M61 43Q80 44 76 56"
        fill="none"
      />
      <Shine d="M39 34 42 32M14 36 17 33" />
    </g>
  ),
  pepper: (
    <g transform="rotate(10 50 50)">
      <path d="M44 33Q48 18 33 12L40 5Q60 11 55 34Z" fill={leaf} />
      <path
        d="M50 28Q73 16 82 35Q87 50 76 82Q72 92 60 88Q50 96 40 88Q26 94 22 76Q8 30 28 26Q38 22 50 28Z"
        fill={yellow}
      />
      <path
        d="M40 88Q32 56 37 41M60 88Q68 56 63 41"
        fill="none"
        stroke="#e78b13"
        strokeWidth="5"
      />
      <Shine d="M23 46Q22 38 28 35M45 42 46 38" />
    </g>
  ),
  mushroom: (
    <g transform="rotate(-9 50 50)">
      <path
        d="M50 10C15 10-6 56 15 61C31 66 71 66 85 61C106 54 85 10 50 10Z"
        fill="#b96842"
      />
      <ellipse cx="50" cy="58" rx="38" ry="10" fill="#f6b67d" />
      <path
        d="M35 55C36 67 12 93 51 93C89 93 64 66 65 55Q50 50 35 55Z"
        fill={pearl}
      />
      <Shine d="M26 32Q31 24 42 22" />
      <Face y={69} dist={10} />
    </g>
  ),
  bread: (
    <g transform="rotate(-8 50 50)">
      <path
        d="M10 32 39 16Q52 10 64 14C87 8 104 28 88 45V74L60 85 16 65Z"
        fill="#db7839"
      />
      <path
        d="M14 53C-5 37 15 18 36 26C57 18 76 36 60 53V77Q60 85 53 85H21Q14 85 14 77Z"
        fill="#ffc067"
      />
      <path
        d="M23 52Q6 29 36 36Q66 29 51 52V75H23Z"
        fill="#fff7cf"
        stroke="none"
      />
      <path d="M70 51 81 46" stroke="#9e4827" />
      <Shine d="M59 20Q73 20 74 34M73 18Q85 20 85 30" />
      <Face x={37} y={54} dist={10} />
    </g>
  ),
  egg: (
    <g transform="rotate(-14 50 50)">
      <path
        d="M67 20C106 23 104 63 81 73C66 94 46 82 27 86C7 87-5 56 14 46C15 15 51 4 67 20Z"
        fill="#fff"
      />
      <circle cx="49" cy="51" r="23" fill={gold} />
      <Shine d="M36 43Q39 37 45 37" />
      <Face x={50} y={50} dist={10} />
    </g>
  ),
  cheese: (
    <g transform="rotate(-7 50 50)">
      <path
        d="M6 47 65 14Q86 24 94 43V60C74 57 73 76 94 75V84H6Z"
        fill={gold}
      />
      <path d="M6 47 65 14Q86 24 94 43Z" fill={yellow} />
      <g stroke="#b6661c" fill="#eb811b" strokeWidth="2">
        <ellipse cx="58" cy="32" rx="9" ry="5" />
        <circle cx="25" cy="64" r="9" />
        <circle cx="47" cy="73" r="4" />
        <circle cx="63" cy="59" r="7" />
      </g>
    </g>
  ),
  sandwich: (
    <g transform="rotate(-8 50 50)">
      <path d="M7 61 50 34 93 61V76L50 90 7 76Z" fill="#d87732" />
      <path
        d="M7 59Q1 68 14 70L50 80 86 70Q99 68 93 59L50 45Z"
        fill="#fb8490"
      />
      <path
        d="M11 47Q-7 64 14 62Q25 75 35 65Q50 80 65 65Q76 75 86 62Q104 63 89 47Z"
        fill={lime}
      />
      <path d="M7 38 50 11 93 38V50L50 63 7 50Z" fill="#ffad50" />
      <path d="M7 38 50 11 93 38 50 51Z" fill="#ffefbd" />
      <path d="M50 51V63M50 80V90" />
      <path d="M42 31h1m12 6h2m2-9h1" stroke="#e6ad6c" strokeWidth="4" />
    </g>
  ),
  pancake: (
    <>
      <Plate />
      {[64, 53, 42].map((y) => (
        <ellipse key={y} cx="50" cy={y} rx="36" ry="14" fill="#f59836" />
      ))}
      <ellipse cx="50" cy="35" rx="36" ry="14" fill="#ffcd6c" />
      <path
        d="M49 26C18 23 20 39 29 39V61C29 69 39 69 39 61V47Q43 42 49 47V53Q54 63 59 53V41Q62 38 68 44Q78 51 77 38Q76 28 49 26Z"
        fill="#b65225"
        stroke="#813b25"
        strokeWidth="2.5"
      />
      <path d="M38 21 48 13 65 18V26L56 33 38 28Z" fill={yellow} />
      <path
        d="M38 21 56 26 65 18M56 26V33"
        stroke="#a8691f"
        fill="none"
        strokeWidth="2"
      />
    </>
  ),
  butter: (
    <>
      <Plate />
      <path d="M14 42 41 26 86 33V60L58 75 14 67Z" fill="#ffdf55" />
      <path d="M14 42 41 26 86 33 58 49Z" fill="#fffab9" />
      <path d="M58 49 86 33V60L58 75Z" fill={gold} />
      <path
        d="M42 72V47L68 31M48 72V48L74 32"
        stroke="#9a6625"
        strokeWidth="2"
        fill="none"
      />
      <Shine d="M22 51v9" />
    </>
  ),
  juice: (
    <>
      <path d="M18 24H82L74 87Q52 99 26 87Z" fill="#b7f1f9" />
      <path d="M44 8H28L44 64" strokeWidth="9" fill="none" />
      <path d="M44 8H28L44 64" strokeWidth="4.5" stroke={berry} fill="none" />
      <path
        d="M23 37Q37 33 52 37Q61 40 77 36L71 84Q52 95 29 84Z"
        fill="#ff9d19"
        stroke="none"
      />
      <path d="M58 15A20 20 0 1 1 84 40Z" fill={gold} />
      <path d="M71 27 68 14M71 27 83 15M71 27H86" stroke={pearl} fill="none" />
      <Shine d="M29 32 32 56" />
      <Face y={60} />
    </>
  ),
  honey: (
    <>
      <path
        d="M27 23V33C1 40 14 92 28 92H72C86 92 99 40 73 33V23Z"
        fill="#ffa317"
      />
      <rect x="22" y="11" width="56" height="15" rx="5" fill="#b95c2c" />
      <path
        d="M20 26H80V37Q80 46 71 39Q65 34 64 42V49Q59 58 54 49V40Q47 33 44 43Q40 48 35 42Q31 35 27 40Q19 44 20 35Z"
        fill={yellow}
      />
      <path d="M14 53Q50 60 86 53L80 77Q50 84 20 77Z" fill={pearl} />
      <path
        d="M48 59Q35 46 33 58Q35 64 46 63M51 59Q60 46 65 56Q66 64 53 63"
        fill="#a9e9ff"
      />
      <ellipse cx="49" cy="68" rx="14" ry="8" fill={gold} />
      <path d="M46 61V75M54 61V75" strokeWidth="5" />
    </>
  ),
  cereal: (
    <>
      <path d="M60 55 83 9Q89 3 93 13L69 58" fill="#a3d6e5" />
      <ellipse cx="50" cy="49" rx="44" ry="17" fill="#fff" />
      {[
        [20, 47],
        [30, 34],
        [40, 50],
        [52, 35],
        [65, 47],
        [78, 41],
        [51, 57],
        [28, 58],
        [76, 57],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="7"
          stroke={i % 3 ? "#d98532" : berry}
          fill={pearl}
          strokeWidth="6"
        />
      ))}
      <path d="M6 49Q50 65 94 49Q88 91 50 89Q12 91 6 49Z" fill={mint} />
      <Shine d="M19 63 25 70" />
      <Face y={67} />
    </>
  ),
  yogurt: (
    <>
      <path d="M23 34 9 13Q8 5 17 6L41 38" fill="#a4dfef" />
      <path d="M17 35H83L74 88Q50 96 26 88Z" fill="#ff7996" />
      <path
        d="M21 51Q37 61 51 49Q66 38 79 47L74 73Q48 82 26 74Z"
        fill={pearl}
        stroke="none"
      />
      <ellipse cx="50" cy="32" rx="37" ry="11" fill="#fee3eb" />
      <path
        d="M23 31C24 16 47 18 50 9C55 21 78 14 78 31Q49 40 23 31Z"
        fill="#fff"
      />
      <path
        d="M38 60C37 52 49 51 50 57C53 50 64 53 62 60Q61 66 50 72Q39 66 38 60Z"
        fill={berry}
        stroke="none"
      />
    </>
  ),
};
