function Floor() {
  return (
    <>
      <path d="M0 320H1000V600H0Z" fill="#ffd99d" />
      <path
        d="M0 401H1000M0 485H1000M0 579H1000M159 401 100 485M342 485 305 579M780 485 847 579M651 401 634 359"
        stroke="#efba7f"
        strokeWidth="5"
      />
      <path d="M0 327H1000" stroke="#b8774a" strokeWidth="28" />
      <path d="M0 324H1000" stroke="#ffedae" strokeWidth="19" />
    </>
  );
}

function Bedroom() {
  return (
    <>
      <defs>
        <pattern
          id="hunt-wall"
          width="70"
          height="80"
          patternUnits="userSpaceOnUse"
        >
          <rect width="70" height="80" fill="#ffc0a7" />
          <path d="M18 0V80" stroke="#ffd1b3" strokeWidth="34" />
          <path
            d="M18 28 22 36 31 40 22 44 18 52 14 44 5 40 14 36Z"
            fill="#fff1cf"
          />
        </pattern>
      </defs>
      <path d="M0 0H1000V360H0Z" fill="url(#hunt-wall)" />
      <Floor />
      <path
        d="M0 170Q50 131 100 170T200 170T300 170T400 170T500 170T600 170T700 170T800 170T900 170T1000 170V315H0Z"
        fill="#ffeace"
      />
      <path
        d="M0 13Q164 114 368 -5M537 -2Q712 106 837 -8"
        stroke="#c36955"
        strokeWidth="4"
        fill="none"
      />
      {[42, 102, 334, 567, 638, 706, 771].map((x, i) => (
        <path
          key={x}
          d="M0 -4 9 17 30 18 12 34 17 55 0 43 -17 55 -12 34 -30 18 -9 17Z"
          transform={`translate(${x} ${[34, 51, 12, 14, 38, 48, 33][i]}) scale(.7)`}
          fill={i % 2 ? "#fff7ae" : "#ffdc65"}
          stroke="#f59e60"
          strokeWidth="4"
        />
      ))}
      <path d="M0 298H391V319H0Z" fill="#db8a54" />
      <path d="M0 296H392" stroke="#ffd18e" strokeWidth="11" />
    </>
  );
}

function Wardrobe() {
  return (
    <>
      <path fill="#e4925a" d="M0 0H1000V600H0Z" />
      <rect
        x="24"
        y="27"
        width="952"
        height="546"
        rx="26"
        fill="#ffdcab"
        stroke="#ca704a"
        strokeWidth="9"
      />
      <rect x="46" y="49" width="909" height="502" rx="16" fill="#8e6fa9" />
      <path d="M53 422H660V547H53ZM675 65H948V531H675Z" fill="#a688ba" />
      <path
        d="M46 60H662M677 223H955"
        fill="none"
        stroke="#fff6df"
        strokeWidth="13"
      />
      <path
        d="M669 44V551M46 400H669M673 201H955"
        fill="none"
        stroke="#b85d4e"
        strokeWidth="28"
      />
      <path
        d="M669 44V551M46 396H669M673 197H955"
        fill="none"
        stroke="#ffce8d"
        strokeWidth="21"
      />
      {[
        [130, 60],
        [340, 60],
        [560, 60],
        [830, 224],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={`translate(${x} ${y})`}
          d="M-15 0a15 15 0 1 1 15 17v14l-61 29H61L0 31"
          stroke="#ffd883"
          strokeWidth="6"
          fill="none"
          strokeLinejoin="round"
        />
      ))}
      {[92, 271, 488, 644, 762, 928].map((x, i) => (
        <path
          key={x}
          transform={`translate(${x} ${[217, 294, 107, 276, 135, 427][i]})`}
          d="M0-27Q2-1 22 0Q2 2 0 27Q-2 2-22 0Q-2-1 0-27"
          fill="#fff0bb"
        />
      ))}
      <path
        d="M723 460H929V533H723Z"
        fill="#ffb269"
        stroke="#a16269"
        strokeWidth="5"
      />
      <path
        d="M791 477q33 35 66 0"
        fill="none"
        stroke="#b86e53"
        strokeWidth="12"
        strokeLinecap="round"
      />
    </>
  );
}

function Bathroom() {
  return (
    <>
      <defs>
        <pattern
          id="hunt-tiles"
          width="90"
          height="90"
          patternUnits="userSpaceOnUse"
        >
          <rect width="90" height="90" fill="#e9fffc" />
          <rect x="2" y="2" rx="8" width="86" height="86" fill="#a8eff2" />
          <path
            d="M11 25 25 11M12 42 42 12"
            stroke="#d9fffd"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </pattern>
      </defs>
      <path d="M0 0H1000V600H0Z" fill="url(#hunt-tiles)" />
      <path d="M0 387H1000V600H0Z" fill="#65c7da" />
      <path d="M0 387H1000" stroke="#d4ffff" strokeWidth="18" />
      <path
        d="M0 475H1000M0 563H1000M240 396 120 600M420 396 380 600M600 396 640 600M780 396 900 600"
        strokeWidth="5"
        stroke="#9ee5ec"
      />
      <path
        d="M60 222H396M514 386H671"
        fill="none"
        stroke="#36a2ae"
        strokeWidth="23"
        strokeLinecap="round"
      />
      <path
        d="M60 216H396M514 380H671"
        fill="none"
        stroke="#fffbd4"
        strokeWidth="14"
        strokeLinecap="round"
      />
      {[
        [943, 212, 26],
        [705, 135, 20],
        [415, 61, 30],
        [455, 104, 13],
        [75, 60, 18],
        [49, 306, 14],
        [519, 447, 16],
        [343, 505, 24],
        [958, 364, 12],
        [781, 259, 34],
        [749, 298, 12],
      ].map(([x, y, r]) => (
        <g
          key={x}
          transform={`translate(${x} ${y}) scale(${r / 20})`}
          fill="white"
          stroke="white"
        >
          <circle r="20" fillOpacity=".2" strokeWidth="2" />
          <path
            d="M-12 -4Q-10 -10 -4 -12"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ))}
    </>
  );
}

function Classroom() {
  return (
    <>
      <path fill="#fff0b4" d="M0 0H1000V350H0Z" />
      <Floor />
      <g fill="none">
        {["#ff9586", "#ffcb67", "#a5d967", "#67cadd", "#c49ff6"].map(
          (color, i) => (
            <circle
              key={color}
              cx="74"
              cy="140"
              r={137 - i * 20}
              stroke={color}
              strokeWidth="20"
            />
          ),
        )}
      </g>
      <path fill="#fff0b4" d="M0 138H224V300H0Z" />
      <path
        fill="#fff"
        d="M0 165V124Q31 98 50 134Q86 128 93 165ZM121 165Q120 126 156 126Q189 77 215 132L238 165Z"
      />
      <rect
        x="221"
        y="25"
        width="554"
        height="282"
        rx="14"
        stroke="#db8e45"
        strokeWidth="20"
        fill="#367e76"
      />
      <rect x="201" y="302" width="593" height="17" rx="7" fill="#ffb468" />
      <g
        stroke="#e1ffe5"
        strokeWidth="5"
        fill="none"
        opacity=".75"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M269 233 295 196 321 233ZM281 262H327M344 260H353M560 257 578 224 596 257 546 238H609Z" />
        <circle cx="461" cy="98" r="22" />
        <path d="M664 78h42v42h-42ZM446 177l18 12 24-29" />
      </g>
      <path
        d="M802 222H981"
        stroke="#da9547"
        strokeWidth="20"
        strokeLinecap="round"
      />
      <path
        d="M802 216H981"
        stroke="#ffcf84"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path d="M0 523Q278 403 550 592V611H0" fill="#60cebc" />
      <path
        d="M0 543Q278 423 505 600"
        stroke="#fff5a4"
        strokeWidth="8"
        strokeDasharray="17 9"
        fill="none"
      />
    </>
  );
}

export const homeWorlds = [
  <Bedroom key="bedroom" />,
  <Wardrobe key="wardrobe" />,
  <Bathroom key="bathroom" />,
  <Classroom key="classroom" />,
];
