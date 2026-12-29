function FruitStand() {
  return (
    <>
      <path d="M0 0H1000V600H0Z" fill="#afeaf0" />
      <path
        d="M0 158Q63 55 196 124T476 134Q510 66 688 110T1000 88V600H0Z"
        fill="#89d890"
      />
      <path
        d="M0 196Q89 125 180 172Q262 93 334 172Q480 122 622 151Q759 97 818 170Q899 136 1000 154V600H0Z"
        fill="#58bb88"
      />
      <path
        d="M28 0H74V600H28ZM926 0H972V600H926Z"
        fill="#d18245"
        stroke="#ad643e"
        strokeWidth="6"
      />
      {[210, 374, 541].map((y, i) => (
        <g transform={`translate(0 ${y})`} key={y}>
          {i !== 0 && (
            <rect
              y="-127"
              width="1000"
              height="128"
              fill={i === 1 ? "#ffdd9c" : "#ffedb2"}
            />
          )}
          <path d="M0-25 53-64H947L1000-25V0H0Z" fill="#ffce7e" />
          <rect
            y="-12"
            width="1000"
            height="53"
            fill="#e49c55"
            stroke="#b96740"
            strokeWidth="5"
          />
          <path d="M5-6H995" stroke="#ffd68b" strokeWidth="8" />
          <path
            d="M50 15H197M256 24H397M420 12H632M700 24H926"
            stroke="#c77a43"
            opacity=".65"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {[26, 974].map((x) => (
            <circle key={x} cx={x} cy="16" r="7" fill="#a55737" />
          ))}
        </g>
      ))}
      <path d="M0 584H1000V605H0Z" fill="#ba7347" />
      {Array.from({ length: 11 }, (_, i) => (
        <g key={i} transform={`translate(${i * 92 - 6} 0)`}>
          <path
            d="M0-5H92V48C92 100 0 100 0 48Z"
            fill={i % 2 ? "#fff5ce" : "#ff6b61"}
            stroke="#c5604f"
            strokeWidth="3"
          />
          <path
            d="M0 40H92"
            stroke={i % 2 ? "#f0c693" : "#cf4b4e"}
            strokeWidth="7"
          />
        </g>
      ))}
    </>
  );
}

function Garden() {
  return (
    <>
      <path d="M0 0H1000V600H0Z" fill="#91e5fd" />
      <path
        d="M63 70Q61 49 103 47C119 18 177 17 184 45Q223 45 227 70ZM670 55Q681 33 719 36Q759-21 803 37Q843 39 839 55Z"
        fill="#eaffff"
      />
      <path
        d="M0 116Q190 34 362 126Q484 49 651 120Q846 67 1000 113V600H0"
        fill="#62c896"
      />
      <path d="M0 180Q215 130 502 163T1000 139V600H0" fill="#a4de59" />
      <g stroke="#bb8249" strokeWidth="4" fill="#ffe59b">
        {Array.from({ length: 18 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${i * 58 - 13} 0)`}
            d="M0 179V106L20 89 40 106V179Z"
          />
        ))}
        <path d="M0 129H1000V152H0Z" />
      </g>
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          transform={`translate(${120 - 56 * i} ${182 + 146 * i}) scale(${0.76 + 0.112 * i} 1)`}
        >
          <path
            d="M0 0H1000L1087 119H-87Z"
            fill="#f6be6d"
            stroke="#7ebb41"
            strokeWidth="12"
            strokeLinejoin="round"
          />
          <path
            d="M0 35Q165-4 334 33T665 33T1000 31L1041 94H-41Z"
            fill="#df9854"
          />
          <path
            d="M-50 120H1050"
            stroke="#78ba43"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {Array.from({ length: 19 }, (_, n) => (
            <ellipse
              key={n}
              cx={n * 55 + 3}
              cy={46 + ((i * 67 + n * 97) % 42)}
              rx={7 + (n % 4)}
              ry="4"
              fill={n % 3 ? "#c77e45" : "#f9c379"}
            />
          ))}
        </g>
      ))}
      {[
        [76, 206],
        [336, 201],
        [655, 174],
        [931, 247],
        [120, 353],
        [858, 384],
        [286, 505],
        [947, 532],
      ].map(([x, y]) => (
        <g
          key={x}
          transform={`translate(${x} ${y})`}
          fill="#58b545"
          stroke="#358f4a"
          strokeWidth="3"
          strokeLinejoin="round"
        >
          <path d="M0 0Q-40-2-39-32Q-16-36 0 0Q3-37 43-37Q28-1 0 0Z" />
          <path d="M0 0 21-20M0 0-21-18" stroke="#338548" fill="none" />
        </g>
      ))}
    </>
  );
}

function Cafe() {
  return (
    <>
      <path d="M0 0H1000V600H0Z" fill="#fce6bb" />
      <rect
        x="60"
        y="-70"
        width="880"
        height="391"
        rx="42"
        fill="#ffe9ba"
        stroke="#c88b5e"
        strokeWidth="9"
      />
      <path d="M82 0H918V310H82Z" fill="#8be1ed" />
      <path d="M82 172Q235 43 421 164Q713 79 918 110V310H82Z" fill="#80d8ad" />
      <path
        d="M82 138Q186 64 358 158Q491 111 654 166Q789 116 918 132V310H82Z"
        fill="#60c6a2"
      />
      <path d="M351 0V224M645 0V224" stroke="#ffefd4" strokeWidth="17" />
      <path
        d="M0 0H103Q93 128 18 169L66 277H0ZM1000 0H897Q907 128 982 169L934 277H1000Z"
        fill="#ff997d"
      />
      <path
        d="M0 154 32 165M1000 154 968 165"
        stroke="#e56e56"
        strokeWidth="14"
      />
      {[351, 645].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M0 0V45" stroke="#8d674b" strokeWidth="6" />
          <circle
            cy="74"
            r="20"
            fill="#fffbbc"
            stroke="#f4b646"
            strokeWidth="4"
          />
          <path
            d="M-53 73Q-39 31 0 31Q39 31 53 73Z"
            fill="#168a85"
            stroke="#346e6d"
            strokeWidth="4"
          />
          <path d="M-42 65H42" stroke="#65cdb9" strokeWidth="5" />
        </g>
      ))}
      <path d="M0 189H1000V285H0Z" fill="#ffe8b6" />
      <rect
        y="211"
        width="1000"
        height="38"
        fill="#d48a52"
        stroke="#995538"
        strokeWidth="5"
      />
      <path d="M0 221H1000" stroke="#ffbf73" strokeWidth="10" />
      <defs>
        <pattern
          id="treasure-cafe-checks"
          width="100"
          height="80"
          patternUnits="userSpaceOnUse"
        >
          <rect width="100" height="80" fill="#fff8d8" />
          <rect width="50" height="80" fill="#f99491" opacity=".45" />
          <rect width="100" height="40" fill="#f99491" opacity=".45" />
        </pattern>
      </defs>
      <path d="M0 268H1000V600H0Z" fill="url(#treasure-cafe-checks)" />
      <path d="M0 268H1000" stroke="#e4776b" strokeWidth="6" />
      <path d="M0 561H1000V600H0Z" fill="#ec746e" />
      <path
        d="M0 577H1000"
        stroke="#fff2ce"
        strokeWidth="5"
        strokeDasharray="14 8"
      />
    </>
  );
}

export const foodWorlds = [
  <FruitStand key="fruit" />,
  <Garden key="garden" />,
  <Cafe key="cafe" />,
];
