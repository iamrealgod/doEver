function Clouds() {
  return (
    <>
      <rect width="1000" height="600" fill="#95e5fe" />
      {[50, 419, 843].map((x, i) => (
        <path
          key={x}
          transform={`translate(${x} ${[81, 44, 68][i]})`}
          fill="#fff"
          opacity=".85"
          d="M-56 0Q-48 -27 -20 -20Q1 -61 36 -28Q83 -44 86 -11Q110 -16 120 0Z"
        />
      ))}
    </>
  );
}

function Farm() {
  return (
    <>
      <Clouds />
      <path
        d="M0 118Q116 59 256 118T565 110Q702 22 847 91Q950 145 1000 99V600H0Z"
        fill="#6ec998"
      />
      <path d="M0 207Q178 126 442 160Q710 192 1000 116V600H0Z" fill="#badd59" />
      <path d="M0 251Q284 166 587 230T1000 201V600H0Z" fill="#98db76" />
      <path d="M0 423Q245 348 492 398T1000 392V600H0Z" fill="#b8e66d" />
      <path
        d="M222 184Q263 222 146 277T209 383Q378 425 400 600H622Q544 421 304 352T272 184"
        fill="#f6d48c"
      />
      {[0, 1].map((i) => (
        <g
          key={i}
          transform={i ? "translate(1000 0) scale(-1 1)" : "translate(0 52)"}
        >
          <path
            d={i ? "M0 183H334M0 210H334" : "M0 183H176M0 210H176"}
            stroke="#fff6d1"
            strokeWidth="12"
          />
          {Array.from({ length: i ? 6 : 3 }, (_, j) => (
            <path
              key={j}
              d="M-10 218V166L0 157L10 166V218Z"
              transform={`translate(${36 + j * 56} 0)`}
              fill="#fff6d1"
              stroke="#deb276"
              strokeWidth="3"
            />
          ))}
        </g>
      ))}
      <g transform="translate(799 96)">
        <path
          d="M-33 67L-13 -11H13L33 67Z"
          fill="#fff2bf"
          stroke="#d9966b"
          strokeWidth="4"
        />
        <path d="M-24 -10L0 -32L24 -10Z" fill="#f3855e" />
        <path d="M-8 67V50Q0 41 8 50V67" fill="#a97560" />
        {[0, 90, 180, 270].map((a) => (
          <path
            key={a}
            transform={`rotate(${a + 30})`}
            d="M0 0V-68L-14 -60V-19Z"
            fill="#fff"
            stroke="#ac8767"
            strokeWidth="3"
          />
        ))}
        <circle r="8" fill="#f8b64c" stroke="#a97560" strokeWidth="3" />
      </g>
      <ellipse cx="273" cy="524" rx="112" ry="31" fill="#d0a265" />
      <path
        d="M208 526Q235 534 273 528M324 512L341 515"
        fill="none"
        stroke="#f1c587"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {Array.from({ length: 42 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${(i * 157 + 7) % 1000} ${267 + ((i * i * 31) % 327)})`}
          d="M-8 -5L0 0L8 -9"
          fill="none"
          stroke={i % 3 ? "#75bf57" : "#e5f694"}
          strokeWidth="4"
          strokeLinecap="round"
        />
      ))}
      {[0, 1].map((i) => (
        <g
          key={i}
          transform={i ? "translate(1000 570) scale(-1 1)" : "translate(0 513)"}
        >
          <path
            d="M0 100V-97Q32 -121 52 -60Q111 -71 104 -15Q151 -15 158 65Z"
            fill="#4ab775"
          />
          <path
            d="M0 100V-49Q36 -62 36 -20Q74 -38 80 12Q116 5 123 47V100Z"
            fill="#258f65"
          />
          <path
            d="M46 -32l16 -8M15 -68l12 9M74 -1l14 -4"
            stroke="#a1e45a"
            strokeWidth="8"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  );
}

function Town() {
  return (
    <>
      <Clouds />
      {Array.from({ length: 14 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${i * 75 - 14} ${168 - ((i * 47) % 97)})`}
        >
          <rect
            width="77"
            height="203"
            rx="9"
            fill={["#74b7cc", "#a298ca", "#79c9cb"][i % 3]}
          />
          <path
            d="M19 26H58M19 53H58M19 80H58M19 107H58"
            stroke="#c8faff"
            strokeWidth="14"
            strokeDasharray="14 10"
          />
        </g>
      ))}
      <path
        d="M0 226Q21 184 70 214Q112 184 147 214Q234 170 309 223Q392 196 425 237H584Q657 205 709 238Q754 188 814 217Q895 170 963 211Q984 179 1000 188V600H0Z"
        fill="#57b18c"
      />
      <path d="M308 290H724V397H308Z" fill="#7f829f" />
      {[374, 516, 658].map((x) => (
        <path
          key={x}
          transform={`translate(${x} 303)`}
          d="M-46 90V46A46 46 0 0 1 46 46V90"
          fill="#586682"
        />
      ))}
      <path
        d="M291 280H734"
        stroke="#414e63"
        strokeWidth="12"
        strokeDasharray="15 13"
      />
      <path d="M286 294H740" stroke="#fbd9ab" strokeWidth="19" />
      <path
        d="M0 239H280Q375 241 350 355L640 356Q640 221 748 208H1000V600H0Z"
        fill="#dddfea"
      />
      <path
        d="M0 252H271Q375 261 313 361L693 360Q633 225 764 220H1000V600H0Z"
        fill="#9daec9"
      />
      <path
        d="M0 350H315M704 316H1000M0 465Q555 430 1000 479"
        stroke="#fffae9"
        strokeWidth="8"
        fill="none"
        strokeDasharray="48 39"
      />
      <path d="M0 540Q232 550 490 570T1000 555V600H0Z" fill="#ffdc98" />
      <path
        d="M0 548Q232 558 490 578T1000 563"
        stroke="#fff6cb"
        strokeWidth="12"
        fill="none"
      />
      <path d="M0 374H143V424H0Z" fill="#ffeab4" />
      <path
        d="M5 398H142"
        stroke="#ffa55e"
        strokeWidth="31"
        strokeDasharray="18 19"
      />
      <g transform="translate(52 205)">
        <path d="M0 0V134" stroke="#536380" strokeWidth="11" />
        <rect x="-20" y="-46" width="40" height="102" rx="12" fill="#3f5873" />
        {["#f45d58", "#ffd95e", "#64df88"].map((color, i) => (
          <circle key={color} cy={i * 29 - 24} r="11" fill={color} />
        ))}
      </g>
    </>
  );
}

function Playroom() {
  return (
    <>
      <rect width="1000" height="600" fill="#ffe6b5" />
      <path
        d="M0 220H1000"
        stroke="#ffefcf"
        strokeWidth="440"
        strokeDasharray="44 44"
      />
      {[40, 690].map((x, i) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path
            d={i ? "M0 22H272V407H0Z" : "M0 22H435V407H0Z"}
            fill="#e59260"
          />
          <rect
            x="16"
            y="41"
            width={i ? 240 : 403}
            height="355"
            fill="#ffd193"
          />
          <rect
            x="16"
            y="260"
            width={i ? 240 : 403}
            height="45"
            fill="#e5aa77"
          />
          <rect
            x="-8"
            y="21"
            width={i ? 288 : 451}
            height="25"
            rx="10"
            fill="#ffb461"
          />
          <rect
            x="-4"
            y="261"
            width={i ? 280 : 443}
            height="22"
            rx="6"
            fill="#ffb461"
          />
        </g>
      ))}
      <path
        d="M-10 43Q276 168 510 0M702 0Q924 118 1030 16"
        fill="none"
        stroke="#ab6444"
        strokeWidth="5"
      />
      {[
        [30, 59, 19],
        [113, 82, 11],
        [201, 95, 0],
        [287, 94, -8],
        [371, 74, -18],
        [450, 38, -28],
        [760, 28, 20],
        [842, 55, 10],
        [926, 65, -6],
      ].map(([x, y, a], i) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) rotate(${a})`}
          d="M-32 0H32L0 55Z"
          fill={["#ff7c83", "#38b6b1", "#ffd13d", "#7f9fdf"][i % 4]}
        />
      ))}
      <path d="M0 403H1000V600H0Z" fill="#e6a96c" />
      <path
        d="M0 452H1000M0 521H1000M0 596H1000M388 403L251 600M625 403L762 600M198 403L0 551M819 403L1000 554"
        stroke="#cc9158"
        strokeWidth="5"
        fill="none"
      />
      <ellipse cx="501" cy="494" rx="472" ry="104" fill="#39aea6" />
      <ellipse cx="501" cy="489" rx="472" ry="101" fill="#70daca" />
      <ellipse
        cx="501"
        cy="489"
        rx="445"
        ry="87"
        stroke="#f3ffda"
        strokeWidth="6"
        strokeDasharray="19 11"
        fill="none"
      />
      <ellipse cx="501" cy="489" rx="387" ry="68" fill="#93ebda" />
    </>
  );
}

export const outsideWorlds = [
  <Farm key="farm" />,
  <Town key="town" />,
  <Playroom key="playroom" />,
];
