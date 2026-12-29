import { memo } from "react";
import { foodWorlds } from "./FoodWorld";
import { homeWorlds } from "./HomeWorld";
import { outsideWorlds } from "./OutsideWorld";

function Cloud({ at }: { at: string }) {
  return (
    <path
      transform={at}
      fill="#fff"
      opacity=".87"
      d="M0 41Q1 16 31 23C45-7 94-11 101 26Q135 12 144 41Z"
    />
  );
}
function Leaf({ at }: { at: string }) {
  return (
    <g transform={at}>
      <path
        d="M0 0Q114-103 184 12L130-2 121-17 118-6 86-5 77-15 75-4Z"
        fill="#16b676"
        stroke="#097765"
        strokeWidth="3"
      />
      <path d="M1 1Q74-41 151-8" stroke="#92e143" strokeWidth="5" fill="none" />
    </g>
  );
}
function Beach() {
  return (
    <>
      <Cloud at="translate(110 40) scale(1.6)" />
      <Cloud at="translate(560 75) scale(1.2)" />
      <Cloud at="translate(870 140) scale(1.5)" />
      <path
        d="M5 222Q152 161 289 202Q390 151 528 219Q677 153 776 200Q876 129 1022 188V260H0"
        fill="#75c6c3"
      />
      <path d="M0 227H1000V500H0" fill="url(#treasure-water)" />
      <path d="M0 228H1000" stroke="#fff" strokeWidth="5" />
      <g fill="none" stroke="#b6fbff" strokeWidth="5" strokeLinecap="round">
        <path d="M211 268h84m-24 13h47m100-12h53m15 0h5M101 301h101M520 245h37M854 298h58m13 0h12M610 308h75M566 335h54" />
        <path d="M371 342q50 9 95-7M371 312l-11-6M361 321l-13-2M471 300l8-10" />
      </g>
      <path
        d="M0 290Q353 367 574 355T1000 303V600H0"
        fill="#fff"
        stroke="#99f7ee"
        strokeWidth="12"
      />
      <path d="M0 304Q333 396 590 376T1000 320V600H0" fill="#ffe7a7" />
      <path d="M0 352Q344 437 565 421Q789 408 1000 358V600H0" fill="#ffd27b" />
      <path d="M0 491Q281 456 477 508Q715 561 1000 458V600H0" fill="#ffe399" />
      <path
        d="M0 563Q177 595 320 557T653 556Q765 603 1000 502V600H0"
        fill="#ffd483"
      />
      {Array.from({ length: 65 }, (_, i) => (
        <ellipse
          key={i}
          cx={(i * 163) % 1000}
          cy={418 + ((i * i * 77) % 172)}
          rx={3 + (i % 4)}
          ry={2 + (i % 3)}
          fill={i % 3 ? "#eca44e" : "#fff9d6"}
        />
      ))}
      <g transform="translate(925 317) scale(.53)">
        <path
          d="M-155 18Q-141-24-80-17Q-19-57 57-16Q108-32 168 18"
          fill="#fff0a1"
        />
        <path
          d="M16 0Q41-76-14-164"
          stroke="#a26c34"
          strokeWidth="22"
          fill="none"
        />
        {[10, -42, -137, 147].map((a) => (
          <Leaf key={a} at={`translate(-14 -153) rotate(${a}) scale(.75)`} />
        ))}
      </g>
      <path
        d="M-34 14Q98 173 8 412H80Q143 201 11 14"
        fill="#da8545"
        stroke="#9d552d"
        strokeWidth="4"
      />
      <path
        d="M64 149 80 141M84 207 105 206M75 265 95 267M56 316 93 325M31 362 84 377"
        stroke="#af632c"
        strokeWidth="11"
      />
      {[-30, 10, 52, 123].map((a) => (
        <Leaf key={a} at={`translate(36 77) rotate(${a}) scale(.9 1.5)`} />
      ))}
      {[24, 58].map((x) => (
        <circle
          cx={x}
          cy={90}
          key={x}
          r="20"
          fill="#985532"
          stroke="#853428"
          strokeWidth="4"
        />
      ))}
      <Leaf at="translate(36 77) rotate(-82)" />
      <Leaf at="translate(-23 611) rotate(-45)" />
      <Leaf at="translate(-23 611) rotate(-8)" />
      <Leaf at="translate(1023 611) rotate(-120)" />
      <Leaf at="translate(1023 611) rotate(-168)" />
    </>
  );
}
function Forest() {
  return (
    <>
      <Cloud at="translate(435 48) scale(1.5)" />
      <path
        d="M0 192Q135 93 343 211Q574 107 742 196Q937 127 1000 181V600H0Z"
        fill="#71c495"
      />
      <path d="M0 291Q129 152 359 242Q691 187 1000 253V600H0Z" fill="#bde654" />
      <path d="M0 317Q496 194 1000 311V600H0" fill="#8bd864" />
      {[0, 1].map((n) => (
        <g key={n} transform={n ? "translate(1040 -74) scale(-1 1)" : ""}>
          <path
            d="M50 0H119Q94 120 244 95Q215 151 130 139Q90 241 178 349Q135 321 122 347Q105 370 61 350L8 369Q70 288 50 0"
            fill="#ad6442"
            stroke="#8c4f38"
            strokeWidth="6"
          />
          <path
            d="M101 178Q76 246 128 314"
            fill="none"
            stroke="#df8751"
            strokeWidth="16"
          />
          <path
            d="M0 6V168Q53 181 53 134Q113 177 153 94Q223 156 261 107Q307 113 328 36Q408 36 454 0Z"
            fill="#209259"
          />
          <path
            d="M0 0V125Q25 141 53 92Q93 132 146 72Q209 127 260 79Q306 79 311 9Q352 23 362 0Z"
            fill="#55ba45"
          />
          <path
            d="M0 0V46Q27 66 61 29Q97 71 142 24Q263 93 290 0Z"
            fill="#a5da37"
          />
          <path d="M0 600V493Q36 492 63 549Q98 517 163 600" fill="#268d54" />
        </g>
      ))}
      {Array.from({ length: 46 }, (_, i) => (
        <path
          key={i}
          transform={`translate(${(i * 41) % 1000} ${335 + ((i * 53) % 256)})`}
          d="M-11-9 0 0 9-14"
          fill="none"
          stroke={i % 4 ? "#60bd41" : "#d7ee73"}
          strokeWidth="6"
          strokeLinecap="round"
        />
      ))}
      <path
        d="M225 562 375 364 670 364 806 562Z"
        fill="url(#treasure-checks)"
        stroke="#bc4252"
        strokeWidth="4"
      />
      <path
        d="M247 554 389 375H660L783 554Z"
        stroke="#fff6ce"
        strokeWidth="4"
        strokeDasharray="12 5"
        fill="none"
      />
    </>
  );
}
function Camp() {
  return (
    <>
      {Array.from({ length: 63 }, (_, i) => (
        <path
          key={i}
          d="M0-8 2-2 7 0 2 2 0 9-2 2-7 0-2-2Z"
          transform={`translate(${(i * 137) % 1000} ${8 + ((i * i * 51) % 282)}) scale(${0.3 + (i % 6) * 0.16})`}
          fill={i % 2 ? "#ffed9b" : "white"}
        />
      ))}
      <path
        d="M0 170 128 76 276 242 366 184 515 266 639 134 815 292 1000 169V600H0"
        fill="#5062a8"
      />
      <path
        d="M67 138 128 76 179 133 130 117 113 137 104 128ZM593 182 639 134 692 182 643 168 620 187 611 172Z"
        fill="#b8bdec"
      />
      <path d="M0 286Q183 231 404 297T1000 251V600H0" fill="#154065" />
      {Array.from({ length: 21 }, (_, i) => (
        <g
          key={i}
          transform={`translate(${i * 50} ${320 - (i % 7) * 11}) scale(${Math.abs(10 - i) * 0.15 + 0.32})`}
        >
          <path
            d="M0-151-50-62-23-70-68 0-31-7-80 53 72 53 39-4 69 0 27-77 48-68Z"
            fill={i % 2 ? "#103961" : "#0e3158"}
          />
        </g>
      ))}
      <path
        d="M0 288Q55 227 131 291Q371 379 787 281T1000 300V600H0"
        fill="#227477"
      />
      <path d="M0 422Q288 334 510 397T1000 368V600H0" fill="#2e8c83" />
      <ellipse cx="500" cy="496" rx="295" ry="110" fill="url(#treasure-glow)" />
      <path
        d="M1000 118Q994 211 793 246"
        fill="none"
        stroke="#362745"
        strokeWidth="21"
      />
      {[180, 305, 377, 723, 842, 954, 635].map((x) => (
        <circle key={x} cx={x} cy={370 + (x % 193)} r="4" fill="#fff979" />
      ))}
    </>
  );
}
const worlds = [
  <Beach />,
  <Forest />,
  <Camp />,
  ...foodWorlds,
  ...homeWorlds,
  ...outsideWorlds,
];

export const World = memo(function World({ place }: { place: number }) {
  return (
    <svg
      className="hunt-world"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="treasure-water" x2="0%" y2="100%">
          <stop stopColor="#1aabd7" />
          <stop offset=".5" stopColor="#44ebd6" />
        </linearGradient>
        <radialGradient id="treasure-glow">
          <stop stopColor="#ffd04d" />
          <stop offset="1" stopColor="#f6953d" stopOpacity="0" />
        </radialGradient>
        <pattern
          id="treasure-checks"
          width="60"
          height="60"
          patternUnits="userSpaceOnUse"
        >
          <rect width="60" height="60" fill="#fff2d9" />
          <path
            d="M0 15H60M15 0V60"
            stroke="#fc5b56"
            strokeOpacity=".6"
            strokeWidth="30"
          />
        </pattern>
      </defs>
      {worlds[place]}
    </svg>
  );
});
