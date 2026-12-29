import { both, coral, Eye, Face, gold, mint, pearl } from "./ArtKit";

const sky = "#55cbfa",
  pink = "#ff75a0",
  wood = "#e6894a",
  violet = "#ab86f8";

export const homeDrawings = {
  bed: (
    <>
      <rect x="5" y="18" width="12" height="66" rx="5" fill={wood} />
      <rect x="12" y="43" width="78" height="25" rx="7" fill={pearl} />
      <rect
        x="16"
        y="31"
        width="29"
        height="16"
        rx="7"
        transform="rotate(12 30 39)"
        fill="#fff"
      />
      <path d="M84 48h11v35H84V69H17V59H84Z" fill={wood} />
      <path d="M37 40H80Q88 40 88 50V70H37Z" fill={sky} />
      <path d="M49 40V70" stroke={pearl} strokeWidth="7" />
      <path
        d="M68 45 71 52 79 53 73 58 75 66 68 62 61 66 63 58 57 53 65 52Z"
        fill={gold}
        stroke="none"
      />
    </>
  ),
  pillow: (
    <g transform="rotate(-13 50 50)">
      <path
        d="M13 31Q3 13 21 22Q48 11 79 22Q98 13 87 31Q97 51 87 69Q98 88 79 78Q51 89 21 78Q3 88 13 69Q3 50 13 31Z"
        fill={pearl}
      />
      <path
        d="M12 52Q20 74 47 74Q76 76 89 54L84 69 87 77 78 74Q51 86 22 74L13 77 17 69Z"
        fill="#bdeff9"
        stroke="none"
      />
      <path
        d="M17 29 23 35M83 29 77 35M17 71 23 65M83 71 77 65M27 45q7 9 14 0M59 45q7 9 14 0M47 55q3 3 6 0"
        fill="none"
      />
      <path d="M24 53h6M70 53h6" stroke={pink} strokeWidth="4" />
    </g>
  ),
  clock: (
    <>
      <circle cx="50" cy="50" r="45" fill={coral} />
      <circle cx="50" cy="50" r="36" fill={pearl} />
      {Array.from({ length: 12 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 30} 50 50)`}
          d={i % 3 ? "M50 19v2" : "M50 19v5"}
        />
      ))}
      <path d="M36 40 50 50 68 34" fill="none" strokeWidth="6" />
      <circle cx="50" cy="50" r="5" fill={gold} />
    </>
  ),
  lamp: (
    <>
      <path
        d="M45 14V8Q50 1 55 8V14M45 50V83H55V50M20 91Q21 77 50 77Q79 77 80 91Z"
        fill={mint}
      />
      <path d="M71 50V68" />
      <circle cx="71" cy="69" r="4" fill={coral} />
      <path d="M30 14H70L85 56H15Z" fill={gold} />
      <path d="M34 20 26 45" stroke={pearl} strokeWidth="6" />
      <path
        d="M10 28 5 24M90 28 95 24M22 64 16 73"
        stroke="#ed7626"
        strokeWidth="5"
      />
      <Face x={52} y={32} dist={10} />
    </>
  ),
  chair: (
    <>
      <path
        d="M24 26H33V86H24ZM66 22H75V82H66ZM13 58H22V94H13ZM58 58H67V94H58Z"
        fill={wood}
      />
      <rect x="18" y="7" width="63" height="28" rx="9" fill={gold} />
      <path d="M22 47H78Q86 47 83 54L72 67H11Q6 64 11 58Z" fill={wood} />
      <path d="M24 44H75Q84 44 76 50L66 58H10Z" fill={coral} />
      <path d="M33 24V17M50 24V17M67 24V17" stroke={pearl} strokeWidth="5" />
    </>
  ),
  window: (
    <>
      <rect x="12" y="9" width="76" height="76" rx="3" fill={wood} />
      <rect x="19" y="16" width="62" height="62" fill={sky} />
      <path
        d="M21 68Q34 50 48 65Q61 42 79 59V76H21"
        fill="#99da53"
        stroke="none"
      />
      <path
        d="M24 39Q23 32 31 33Q36 19 45 34L48 39Z"
        stroke="none"
        fill="white"
      />
      <circle cx="65" cy="30" r="8" stroke="none" fill={gold} />
      <path
        d="M47 16H53V44H81V50H53V78H47V50H19V44H47Z"
        fill="#ffd898"
        strokeWidth="2"
      />
      <rect x="5" y="83" width="90" height="9" rx="3" fill="#ffbc69" />
    </>
  ),
  door: (
    <>
      <path d="M15 94V7H85V94Z" fill="#ffae60" />
      <path d="M22 94V14H78V94Z" fill={mint} />
      <path
        d="M31 42V23H69V42ZM31 85V66H69V85Z"
        fill="#96f2ca"
        stroke="#11726e"
      />
      <circle cx="65" cy="54" r="7" fill={gold} />
      <path d="M62 53 64 51" stroke={pearl} />
      <path d="M10 94H90" strokeWidth="5" />
    </>
  ),
  rug: (
    <g transform="rotate(-14 50 50)">
      <path d="M7 28h86M5 39h90M5 50h90M5 61h90M7 72h86" strokeWidth="5" />
      <path d="M13 19H87V81H13Z" fill={coral} />
      <path d="M21 27H79V73H21Z" fill="#e6375a" stroke={pearl} />
      <path d="M30 50 50 32 70 50 50 68Z" fill={gold} stroke="none" />
      <path d="M41 50 50 42 59 50 50 58Z" fill={mint} stroke="none" />
    </g>
  ),
  mirror: (
    <g transform="rotate(18 50 50)">
      <rect x="43" y="57" width="14" height="39" rx="7" fill={gold} />
      <ellipse cx="50" cy="37" rx="30" ry="33" fill={gold} />
      <ellipse cx="50" cy="37" rx="23" ry="26" fill="#a6f0ff" />
      <path d="M35 43 52 21M42 52 62 26" stroke="white" strokeWidth="6" />
      <circle cx="50" cy="85" r="3" stroke="none" fill={pink} />
    </g>
  ),
  sofa: (
    <>
      <path d="M14 70V84H25V70M75 70V84H86V70" fill={wood} />
      {both(
        <rect x="12" y="20" width="38" height="45" rx="12" fill="#ffa69a" />,
      )}
      <path
        d="M26 56H74V51A11 11 0 0 1 96 51L92 70Q91 77 83 77H17Q9 77 8 70L4 51A11 11 0 0 1 26 51Z"
        fill={coral}
      />
      <path d="M26 54H74V67H26ZM50 54V67" fill="#ff886b" />
      <path d="M30 33v4M70 33v4" stroke="#c24057" strokeWidth="5" />
    </>
  ),
  shirt: (
    <>
      <path d="M36 10H64L96 32 81 52 73 46V89H27V46L19 52 4 32Z" fill={sky} />
      <path
        d="M50 26V87M37 10 31 21 41 32 50 24 59 32 69 21 63 10Z"
        fill={pearl}
      />
      <path d="M37 10 50 24 63 10Z" />
      <path d="M57 43H69V54L63 58 57 54Z" fill={pearl} strokeWidth="2" />
      {[39, 55, 71].map((y) => (
        <circle key={y} cx="50" cy={y} r="3" stroke="none" />
      ))}
    </>
  ),
  pants: (
    <>
      <path d="M24 6H76L87 91 60 94 50 42 40 94 13 91Z" fill="#4f94ee" />
      <path
        d="M24 6H76V16H24ZM14 82 41 85 40 94 13 91ZM86 82 59 85 60 94 87 91Z"
        fill="#99e0ff"
      />
      <path
        d="M38 17Q37 30 21 30M62 17Q63 30 79 30M49 17V33Q56 32 56 25V17"
        fill="none"
      />
      <circle cx="50" cy="11" r="3" stroke="none" fill={gold} />
    </>
  ),
  dress: (
    <>
      <path
        d="M37 6Q50 21 63 6Q85 9 81 30L68 33 64 43Q84 60 92 84Q50 101 8 84Q16 60 36 43L32 33 19 30Q15 9 37 6Z"
        fill={pink}
      />
      <path d="M36 38H64V46H36ZM32 33 30 25M68 33 70 25" fill={pearl} />
      <path d="M15 78Q50 92 85 78" fill="none" stroke={pearl} strokeWidth="5" />
      <path d="M50 43Q27 26 33 52ZM50 43Q73 26 67 52Z" fill={gold} />
      <circle cx="50" cy="43" r="5" fill={gold} />
      <path d="M38 59 34 69M62 59 66 69" stroke="#c9376d" strokeWidth="5" />
    </>
  ),
  hat: (
    <g transform="rotate(10 50 50)">
      <ellipse cx="50" cy="61" rx="46" ry="17" fill={gold} />
      <path d="M21 54Q22 21 50 21Q78 21 79 54Q50 67 21 54Z" fill="#ffdf82" />
      <path d="M21 54 23 43Q50 54 77 43L79 54Q50 67 21 54Z" fill={coral} />
      <path d="M30 38Q33 31 40 30" stroke={pearl} fill="none" strokeWidth="5" />
      <circle cx="69" cy="51" r="9" fill={pearl} />
      <circle cx="69" cy="51" r="4" stroke="none" fill={coral} />
    </g>
  ),
  socks: (
    <g transform="rotate(12 50 50)">
      {[0, 40].map((x) => (
        <g key={x} transform={`translate(${x} ${x / 3})`}>
          <path
            d="M23 11H48V56Q48 78 18 78C0 78 0 55 19 54Q23 53 23 50Z"
            fill={pearl}
          />
          <path
            d="M21 10H50V22H21ZM8 60Q15 54 22 59Q29 66 21 78Q1 80 8 60ZM48 47V58L45 66Q28 61 37 51Q42 47 48 47Z"
            fill={mint}
          />
          <path d="M27 30H44M27 38H44" stroke={coral} strokeWidth="5" />
        </g>
      ))}
    </g>
  ),
  shoes: (
    <>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? "translate(21 30)" : "translate(3 -4)"}>
          <path
            d="M5 49 9 28Q16 39 29 23L41 17Q45 32 62 36Q72 39 71 51Z"
            fill={i ? coral : "#d74741"}
          />
          <path d="M5 49H71V57Q49 64 5 57Z" fill={pearl} />
          <path d="M42 26 35 33M49 33 42 40" stroke={pearl} strokeWidth="5" />
          <path d="M56 36Q50 39 50 49H71Q72 38 56 36Z" fill={pearl} />
        </g>
      ))}
    </>
  ),
  coat: (
    <>
      <path d="M31 25Q19 5 50 5Q81 5 69 25Z" fill={pearl} />
      <path
        d="M32 18 50 29 68 18Q84 21 88 37L96 66 80 73 73 55 76 92H24L27 55 20 73 4 66 12 37Q16 21 32 18Z"
        fill={gold}
      />
      <path
        d="M34 21 42 30 50 29 58 30 66 21M28 44 27 55M72 44 73 55M50 30V90"
        fill="none"
        strokeWidth="4"
      />
      <path d="M29 66 41 60V78H29ZM71 66 59 60V78H71Z" fill={coral} />
      <rect x="46" y="29" width="8" height="12" rx="2" fill={pearl} />
    </>
  ),
  scarf: (
    <g transform="rotate(12 50 50)">
      <path
        d="M24 68V82M30 68V82M36 68V82M57 75V91M64 75V91M71 75V91"
        strokeWidth="4"
      />
      <path d="M26 34 20 75H42L50 39 55 84H78L75 31Z" fill={coral} />
      <path d="M26 64H40M58 72H74M58 59H73" stroke={pearl} strokeWidth="6" />
      <ellipse cx="50" cy="25" rx="34" ry="14" fill="#b12143" />
      <path d="M16 25Q45 46 84 22V39Q53 61 19 43Z" fill={coral} />
      <path
        d="M30 35 31 43M44 38 45 46M58 36 59 44M71 33 72 40"
        stroke={pearl}
        strokeWidth="5"
      />
    </g>
  ),
  gloves: both(
    <g transform="rotate(-9 25 50)">
      <path
        d="M13 77Q4 64 6 39Q7 32 14 36V24Q17 15 22 22V16Q27 9 31 16V23Q37 16 40 24V48Q47 37 49 48Q49 59 39 75Z"
        fill={violet}
      />
      <path d="M14 36V45M22 22V38M31 23V38" />
      <rect x="10" y="71" width="32" height="14" rx="5" fill={pearl} />
      <path
        d="M26 65Q6 49 20 49Q24 49 26 53Q31 44 36 51Q39 57 26 65"
        fill={pearl}
        stroke="none"
      />
    </g>,
  ),
  skirt: (
    <>
      <path d="M27 20H73Q78 50 94 74Q50 93 6 74Q22 50 27 20Z" fill={mint} />
      <path
        d="M32 35 21 78M44 36 40 82M56 36 60 82M68 35 79 78"
        stroke="#0b8982"
        strokeWidth="4"
      />
      <rect x="25" y="14" width="50" height="13" rx="3" fill={pearl} />
      <path d="M14 66Q50 78 86 66" fill="none" stroke={pearl} strokeWidth="5" />
      <circle cx="62" cy="20" r="4" fill={gold} stroke="none" />
    </>
  ),
  toothbrush: (
    <g transform="rotate(29 50 50)">
      <path d="M43 8H66V29H43Z" fill={pearl} />
      <path d="M47 14H64M47 22H64" stroke={sky} strokeWidth="4" />
      <path
        d="M44 7V41Q51 64 53 88C54 98 37 98 36 89L33 44V7Q39 2 44 7Z"
        fill={mint}
      />
      <path d="M41 54 45 80" stroke={pearl} strokeWidth="5" />
      <path d="M67 6Q78 5 74 18Q71 28 77 31Q70 34 67 29Z" fill={sky} />
    </g>
  ),
  toothpaste: (
    <g transform="rotate(22 50 50)">
      <rect x="37" y="78" width="26" height="16" rx="3" fill={sky} />
      <path d="M25 9H75L66 81H34Z" fill={pearl} />
      <path d="M28 31Q46 39 72 22L68 58Q52 69 32 63Z" fill={sky} />
      <rect x="24" y="6" width="52" height="8" rx="2" fill={coral} />
      <path
        d="M42 48Q34 33 50 38Q65 31 58 48Q56 59 53 51Q50 44 47 51Q43 60 42 48"
        stroke="none"
        fill="white"
      />
      <path d="M38 74H62" stroke={coral} strokeWidth="5" />
    </g>
  ),
  soap: (
    <g transform="rotate(-15 50 50)">
      <rect x="8" y="38" width="84" height="44" rx="17" fill={pink} />
      <rect x="8" y="29" width="84" height="40" rx="17" fill="#ffbfcb" />
      <Face y={46} />
      <g fill="#d5f9fd" stroke="#3085b9" strokeWidth="2.5">
        <circle cx="70" cy="22" r="12" />
        <circle cx="54" cy="28" r="7" />
        <circle cx="27" cy="11" r="6" />
      </g>
      <path d="M65 20 69 16" stroke="white" strokeWidth="4" />
    </g>
  ),
  towel: (
    <>
      <path d="M26 16H81V76H26Z" fill="#ed7698" />
      <path d="M7 17H93" strokeWidth="9" />
      <path d="M17 83V18Q17 9 29 9H76Q68 10 68 20V83Z" fill="#ffa4b3" />
      <path d="M25 84v6M37 84v6M49 84v6M61 84v6" strokeWidth="4" />
      <path d="M20 64H65M20 73H65" stroke={pearl} strokeWidth="5" />
      <path d="M25 21V46M61 40V53" stroke="#e4678c" strokeWidth="4" />
    </>
  ),
  bathtub: (
    <>
      <path d="M24 73 20 85H30L35 73M65 73 70 85H80L76 73" fill={gold} />
      <path d="M11 45Q14 78 33 78H67Q86 78 89 45Z" fill="#c4edf9" />
      <path d="M18 43V21Q18 9 30 9Q42 9 42 21" strokeWidth="8" fill="none" />
      <path
        d="M14 44Q11 28 29 32Q36 16 51 28Q59 18 68 30Q86 24 86 44Z"
        fill="white"
      />
      <rect x="4" y="40" width="92" height="10" rx="5" fill="white" />
      <circle cx="80" cy="16" r="6" fill={pearl} />
      <path
        d="M22 56Q25 67 33 68H52"
        fill="none"
        stroke="white"
        strokeWidth="6"
      />
    </>
  ),
  comb: (
    <g transform="rotate(-32 50 50)">
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} d={`M${10 + i * 7} 40V71`} strokeWidth="4" />
      ))}
      <path d="M5 44V34Q5 29 12 29H88Q95 29 95 36Q95 44 88 44Z" fill={coral} />
      <circle cx="86" cy="36.5" r="3" fill={pearl} stroke="none" />
      <path d="M10 36H55" stroke="#ffba8a" />
    </g>
  ),
  sink: (
    <>
      <path d="M39 49H61L64 85Q68 92 61 92H39Q32 92 36 85Z" fill="#bbe3ed" />
      <path
        d="M41 37V16Q41 7 50 7H65Q71 7 71 13V22H61V18H53V37"
        fill="#afc2d7"
      />
      <rect x="18" y="25" width="14" height="15" rx="4" fill={coral} />
      <rect x="72" y="25" width="14" height="15" rx="4" fill={sky} />
      <path d="M10 38Q10 62 37 64H63Q90 62 90 38Z" fill="#dbf7ff" />
      <rect x="6" y="33" width="88" height="11" rx="5" fill="white" />
      <path
        d="M24 51Q28 56 44 56H59"
        stroke={sky}
        fill="none"
        strokeWidth="4"
      />
    </>
  ),
  shower: (
    <>
      <path
        d="M11 87V27C11 2 58 2 58 26H47C47 14 22 15 22 27V87Z"
        fill="#98b6ca"
      />
      <path d="M30 45Q31 21 53 21Q75 21 77 45Z" fill={sky} />
      <rect x="26" y="39" width="55" height="10" rx="5" fill={pearl} />
      <path
        d="M37 57 32 68M53 57V69M70 57 75 68M29 77 25 86M53 79V91M79 77 83 87"
        stroke="#008fce"
        strokeWidth="6"
      />
    </>
  ),
  duck: (
    <>
      <path
        d="M40 47A22 22 0 1 1 65 50Q79 54 92 42Q100 86 56 86H40Q10 83 14 63Q16 47 40 47Z"
        fill={gold}
      />
      <path d="M33 34Q17 38 7 34Q4 50 29 48L37 43Z" fill={coral} />
      <Eye x={43} y={30} r={5} />
      <path d="M47 42h6" stroke={coral} strokeWidth="5" />
      <path
        d="M36 68Q39 55 50 59Q60 63 76 59Q73 75 57 76Q35 80 36 68"
        fill="#ffe87b"
        stroke="#d88421"
      />
    </>
  ),
  shampoo: (
    <>
      <path d="M45 28V16H25V8H58V28" fill={pearl} />
      <rect x="38" y="21" width="26" height="12" rx="3" fill={violet} />
      <rect x="22" y="32" width="56" height="61" rx="16" fill={mint} />
      <rect
        x="29"
        y="44"
        width="42"
        height="36"
        rx="10"
        fill={pearl}
        stroke="none"
      />
      <path d="M50 48Q70 73 50 75Q30 73 50 48Z" fill={sky} strokeWidth="2" />
      <path d="M45 65V68" stroke="white" strokeWidth="4" />
      <circle cx="25" cy="26" r="5" fill={sky} />
    </>
  ),
  book: (
    <>
      <path d="M4 19H96V83Q72 77 50 88Q28 77 4 83Z" fill={coral} />
      {both(
        <>
          <path d="M10 14Q33 11 50 23V81Q33 70 10 74Z" fill={pearl} />
          <path d="M17 56 42 60M17 64 42 68" stroke="#b29182" />
        </>,
      )}
      <path d="M16 47 25 34 31 39 37 31 44 50Z" fill={mint} stroke="none" />
      <circle cx="21" cy="26" r="5" fill={gold} stroke="none" />
      <path d="M58 33 83 29M58 43 83 39M58 52 83 48" stroke="#b29182" />
      <path d="M67 16V39L73 33 79 37V14Z" fill={coral} />
    </>
  ),
  pencil: (
    <g transform="rotate(39 50 50)">
      <rect x="39" y="3" width="22" height="26" rx="6" fill={pink} />
      <path d="M39 23H61V76L50 96 39 76Z" fill="#ffdb9b" />
      <path d="M39 21H61V76L56 72 50 76 44 72 39 76Z" fill={gold} />
      <path d="M45 87H55L50 96Z" />
      <path d="M45 27V64" stroke={pearl} strokeWidth="4" />
      <rect x="37" y="15" width="26" height="9" fill={sky} />
    </g>
  ),
  ruler: (
    <g transform="rotate(-36 50 50)">
      <rect x="3" y="34" width="94" height="32" rx="4" fill={gold} />
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} d={`M${10 + i * 8} 35v${i % 5 ? 8 : 15}`} />
      ))}
      <path d="M25 57H84" stroke={pearl} strokeWidth="4" />
      <circle cx="12" cy="57" r="4" fill={pearl} />
    </g>
  ),
  eraser: (
    <g transform="rotate(-31 50 50)">
      <rect x="9" y="26" width="82" height="48" rx="9" fill={pink} />
      <path d="M10 57H90M57 57V74" fill="none" />
      <path d="M32 26H65V74H32Z" fill={sky} />
      <path d="M34 57H63" stroke={pearl} strokeWidth="6" />
      <path
        d="M17 42V38Q17 34 23 34"
        fill="none"
        stroke={pearl}
        strokeWidth="4"
      />
    </g>
  ),
  scissors: (
    <g transform="rotate(19 50 50)">
      {both(<path d="M31 65 64 9Q71 1 70 15L56 51 39 69Z" fill="#c9e9f0" />)}
      <circle cx="50" cy="47" r="5" fill={gold} />
      {both(
        <path
          d="M11 76a18 18 0 1 0 36 0a18 18 0 1 0 -36 0M21 76a8 8 0 1 0 16 0a8 8 0 1 0 -16 0"
          fill={coral}
          fillRule="evenodd"
        />,
      )}
    </g>
  ),
  backpack: (
    <>
      <rect x="36" y="5" width="28" height="22" rx="8" fill={gold} />
      {both(<rect x="8" y="31" width="24" height="55" rx="10" fill={mint} />)}
      <rect x="15" y="16" width="70" height="77" rx="24" fill={coral} />
      <rect x="24" y="52" width="52" height="33" rx="10" fill={gold} />
      <path d="M25 62H75M64 63V70" />
      <Face y={33} />
    </>
  ),
  crayon: (
    <g transform="rotate(32 50 50)">
      <path d="M35 88V25L43 8Q49 1 57 8L65 25V88Q50 97 35 88Z" fill={coral} />
      <path d="M35 32H65V83H35Z" fill="#ffb897" />
      <path d="M36 40H64M36 75H64" strokeWidth="5" />
      <ellipse cx="50" cy="58" rx="8" ry="11" fill={coral} stroke="none" />
    </g>
  ),
  desk: (
    <>
      <path
        d="M10 37H20V90H10ZM80 37H90V90H80ZM27 37H35V78H27ZM65 37H73V78H65Z"
        fill="#5dacc7"
      />
      <rect x="10" y="32" width="80" height="26" rx="3" fill={wood} />
      <path d="M17 39H83V51H17Z" fill="#9f4c29" />
      <path d="M4 27 18 12H82L96 27V36H4Z" fill={gold} />
      <path d="M5 27H95" />
      <path d="M29 17H46L42 22H24Z" fill={pearl} stroke="none" />
    </>
  ),
  globe: (
    <>
      <path d="M49 70V86Q32 86 29 94H71Q68 86 54 86V70Z" fill={wood} />
      <path
        d="M74 7A42 42 0 0 1 24 74M26 73 76 5"
        fill="none"
        strokeWidth="5"
      />
      <circle cx="49" cy="41" r="32" fill={sky} />
      <path
        d="M21 32Q24 22 35 16L46 23 41 31 31 30 31 41 38 45 42 40 56 47 44 69 37 56 35 46 23 42ZM57 12Q71 16 76 29L67 37 63 31 57 37 52 25ZM70 46 78 42Q77 56 65 66L60 57Z"
        fill="#94df4c"
        stroke="none"
      />
      <path d="M26 29Q31 20 40 18" stroke={pearl} strokeWidth="4" fill="none" />
    </>
  ),
  notebook: (
    <g transform="rotate(-13 50 50)">
      <rect x="15" y="9" width="72" height="84" rx="7" fill={violet} />
      <rect x="17" y="6" width="65" height="80" rx="5" fill={pearl} />
      <path d="M32 9V84" stroke={pink} strokeWidth="2" />
      {[18, 33, 48, 63, 78].map((y) => (
        <path key={y} d={`M10 ${y}h13`} strokeWidth="6" />
      ))}
      <path
        d="M38 21H73M38 34H73M38 47H73M38 60H73M38 73H73"
        stroke="#6abbdf"
      />
    </g>
  ),
};
