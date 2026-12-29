import { ink, pearl, gold, coral, mint, both, Eye, Face } from "./ArtKit";

const pink = "#ff98a9",
  sky = "#82e8fa",
  blue = "#2782e6",
  chestnut = "#ac5537";

const wheels = both(
  <>
    <circle cx="23" cy="68" r="10" />
    <circle cx="23" cy="68" r="4.5" fill={pearl} stroke="none" />
  </>,
);

export const outsideDrawings = {
  dog: (
    <>
      <path d="M65 80Q75 81 81 63C85 53 96 55 94 67Q90 89 66 90Z" fill={gold} />
      <path
        d="M27 73Q32 46 50 47Q70 45 74 74Q88 94 68 93H31Q12 94 27 73Z"
        fill="#f8a63a"
      />
      <path d="M37 89V74Q50 54 63 74V89" fill={pearl} stroke="none" />
      {both(
        <path d="M33 74Q30 84 29 88Q28 96 40 95Q47 96 45 78" fill={pearl} />,
      )}
      <path d="M28 51H72V62Q50 69 28 62Z" fill={coral} />
      <circle cx="50" cy="65" r="6" fill={gold} />
      <path d="M18 39C18-6 82-6 82 39Q84 60 50 60T18 39" fill={gold} />
      <path
        d="M45 10Q50 33 36 39L62 42Q50 28 55 10Z"
        fill={pearl}
        stroke="none"
      />
      {both(
        <>
          <path d="M33 13C13 2 -3 32 10 47Q22 57 27 33Z" fill={chestnut} />
          <Eye x={36} y={32} r={4.7} />
        </>,
      )}
      <ellipse cx="50" cy="47" rx="16" ry="11" fill={pearl} stroke="none" />
      <path d="M42 47Q42 64 50 63T58 47" fill={pink} />
      <path d="M39 45Q44 54 50 46Q56 54 61 45" fill="none" />
      <path d="M45 40Q50 39 55 40Q50 48 45 40" />
    </>
  ),
  cat: (
    <>
      <path
        d="M62 85Q87 92 87 66C87 50 70 43 77 32"
        fill="none"
        strokeWidth="16"
      />
      <path
        d="M62 85Q87 92 87 66C87 50 70 43 77 32"
        fill="none"
        strokeWidth="10"
        stroke="#ee922d"
      />
      <path
        d="M82 71L92 73M80 55L90 52M72 39L82 37"
        fill="none"
        stroke="#a54a30"
        strokeWidth="5"
      />
      <g transform="translate(-9 0)">
        <path
          d="M30 45C14 72 16 93 38 93H62C84 93 86 72 70 45"
          fill="#ffad48"
        />
        <path d="M34 85Q34 58 50 58Q66 58 66 85" fill={pearl} stroke="none" />
        {both(
          <path d="M37 73Q37 79 33 84C20 95 51 101 47 88V77" fill={pearl} />,
        )}
        <path
          d="M17 37L18 7Q20 3 39 18Q50 15 61 18Q80 3 82 7L83 37Q87 61 50 61T17 37"
          fill="#ffad48"
        />
        <path
          d="M40 20L43 29 46 19M48 18L51 31 55 18M57 19L59 28 63 21"
          fill="#c56534"
          stroke="none"
        />
        {both(
          <>
            <path d="M22 14L31 22L22 27Z" fill={pink} stroke="none" />
            <Eye x={35} y={38} r={5} />
            <path d="M26 45L12 43M26 49L14 52" strokeWidth="2.5" />
          </>,
        )}
        <path d="M46 45H54L50 49Z" fill={pink} />
        <path
          d="M42 50Q46 55 50 49Q54 55 58 50"
          fill="none"
          strokeWidth="2.4"
        />
      </g>
    </>
  ),
  cow: (
    <>
      <path d="M79 48Q96 42 94 64" fill="none" strokeWidth="4" />
      <path d="M94 58Q98 66 92 74Q85 65 94 58" />
      {both(<path d="M25 63V90H37V60" fill={pearl} />)}
      <ellipse cx="56" cy="73" rx="15" ry="10" fill={pink} />
      <rect x="18" y="37" width="68" height="39" rx="19" fill="#fff" />
      <path d="M62 39Q44 55 60 62Q72 68 70 53Q84 54 79 43Q71 37 62 39M33 68Q39 54 48 74H33Z" />
      <path d="M23 86H38M62 86H77" strokeWidth="7" />
      <g transform="translate(-13 0)">
        {both(
          <>
            <path d="M35 25Q22 23 27 8Q31 15 41 16" fill={gold} />
            <path d="M30 25Q18 17 8 27Q10 41 30 38" fill={ink} />
            <path d="M15 28L23 31" stroke={pink} />
          </>,
        )}
        <rect x="23" y="16" width="54" height="48" rx="21" fill="#fff" />
        <path d="M27 28Q36 12 52 18Q58 28 42 30Q47 45 25 43Z" />
        <circle cx="37" cy="36" r="6" fill="#fff" stroke="none" />
        <Eye x={37} y={36} />
        <Eye x={63} y={36} />
        <rect x="25" y="44" width="50" height="23" rx="12" fill={pink} />
        <path d="M38 52V55M62 52V55" strokeWidth="5" />
        <path d="M46 59Q50 62 54 59" fill="none" strokeWidth="2.5" />
      </g>
    </>
  ),
  horse: (
    <>
      <path d="M70 46Q94 28 95 75Q84 69 75 58L79 66Z" fill="#632f35" />
      <path d="M36 62L26 87H39L51 65M57 62L72 86H85L71 57" fill={chestnut} />
      <path d="M40 66L47 89H59L54 65M65 68L58 89H70L79 61" fill="#dd7947" />
      <path d="M30 85H38M48 88H58M59 88H69M73 85H83" strokeWidth="6" />
      <path
        d="M25 37Q18 69 43 70H62Q85 70 79 50Q76 41 66 41H51Q50 14 29 15Z"
        fill="#dd7947"
      />
      <path d="M47 40V48Q47 65 62 60Q69 56 67 41Z" fill={mint} />
      <path d="M44 39H67Q72 39 69 46H45Z" fill={coral} />
      <path
        d="M17 27L7 38Q-1 58 20 56L39 45Q54 35 42 15L35 5L32 16L21 8L20 20Z"
        fill="#ef9655"
      />
      <path d="M6 41Q18 36 25 54Q0 63 6 41" fill="#ffd7ad" stroke="none" />
      <path
        d="M39 16Q61 12 60 29L56 27L60 38Q44 39 40 22Q29 33 12 22Q19 13 39 16"
        fill="#70323a"
      />
      <Eye x={29} y={33} r={4.5} />
      <path d="M12 44V46M15 54Q20 53 20 49" fill="none" />
    </>
  ),
  pig: (
    <>
      <path
        d="M76 55Q99 58 92 41C85 28 80 48 96 36"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M76 55Q99 58 92 41C85 28 80 48 96 36"
        strokeWidth="2.5"
        stroke={pink}
        fill="none"
      />
      <path d="M22 54V84H35L38 60M58 62L63 84H75V56" fill={pink} />
      <path d="M23 82H34M64 82H74" strokeWidth="7" />
      <ellipse cx="50" cy="51" rx="35" ry="24" fill={pink} />
      <g transform="translate(-11 -2)">
        <rect x="19" y="23" width="62" height="49" rx="24" fill="#ffb4be" />
        {both(
          <>
            <path d="M41 24Q25 8 16 18Q15 28 22 38Z" fill="#f67e99" />
            <Eye x={34} y={43} />
            <path d="M27 51H33" stroke={pink} strokeWidth="5" />
          </>,
        )}
        <ellipse cx="50" cy="55" rx="14" ry="10" fill="#ff7995" />
        <path d="M45 53V57M55 53V57" strokeWidth="4" />
      </g>
    </>
  ),
  sheep: (
    <>
      {both(<path d="M26 61V86Q30 91 36 86L39 63" fill="#5d4860" />)}
      <path
        d="M23 36Q13 18 36 18Q55 3 64 20Q85 14 85 34Q105 47 87 60Q86 81 65 74Q54 87 36 74Q14 78 16 62Q-5 47 23 36"
        fill="#fff"
      />
      <path
        d="M75 54Q85 51 82 43M54 66Q58 61 65 64"
        fill="none"
        stroke="#c4cfeb"
      />
      <g transform="translate(-9 0)">
        {both(<path d="M35 33Q17 28 13 43Q13 56 36 43" fill="#5d4860" />)}
        <ellipse cx="50" cy="44" rx="23" ry="25" fill="#705062" />
        {both(
          <>
            <circle cx="40" cy="45" r="6" fill="#fff" stroke="none" />
            <Eye x={41} y={45} />
            <path d="M36 53H40" stroke={pink} strokeWidth="4" />
          </>,
        )}
        <path d="M47 54L50 57L53 54M50 57V60" fill="none" stroke={pearl} />
        <path
          d="M30 36Q16 27 30 17Q31 7 44 11Q58 3 64 15Q81 15 73 31Q69 39 56 34Q48 42 40 35Z"
          fill="#fff"
        />
      </g>
    </>
  ),
  goat: (
    <>
      <path d="M71 50Q79 35 90 33Q98 56 71 56" fill={pearl} />
      <path d="M24 60V90H35L40 60M62 60V90H73L76 60" fill="#e7aa6a" />
      <path d="M25 88H34M63 88H72" strokeWidth="7" />
      <rect x="19" y="40" width="63" height="36" rx="17" fill={pearl} />
      <path
        d="M59 41Q52 56 67 60Q75 63 80 54Q76 41 59 41"
        fill="#eab775"
        stroke="none"
      />
      <g transform="translate(-12 0)">
        {both(
          <>
            <path d="M33 26Q26 12 34 4L45 22" fill="#997260" />
            <path d="M35 26Q21 23 17 19Q10 36 32 40" fill="#eab775" />
          </>,
        )}
        <path d="M41 56L39 79L48 73L51 81L60 59" fill={chestnut} />
        <path
          d="M27 43Q18 17 50 18Q82 17 73 43L63 62Q50 73 37 62Z"
          fill="#eab775"
        />
        <path
          d="M44 20Q50 33 39 49Q30 66 50 65Q70 66 61 49Q50 33 56 20"
          fill={pearl}
          stroke="none"
        />
        {both(<Eye x={37} y={37} />)}
        <path d="M46 51H54L50 55Z" />
        <path d="M44 58Q49 62 56 58" fill="none" strokeWidth="2.4" />
      </g>
    </>
  ),
  chicken: (
    <>
      <path d="M38 70V91H26M57 70V91H45" fill="none" strokeWidth="5" />
      <path d="M66 48C88 19 97 34 87 46Q103 49 81 64L68 69" fill="#258290" />
      <path d="M27 21Q14 5 33 12Q43-4 49 14Q64 9 55 24" fill={coral} />
      <path
        d="M17 39Q14 18 36 18Q52 16 59 37L79 49Q88 78 50 79Q15 79 17 39"
        fill="#fffdf4"
      />
      <path d="M22 41Q31 63 17 59Q11 55 16 42Z" fill={coral} />
      <path d="M21 34L5 42L22 46Z" fill={gold} />
      <Eye x={33} y={33} r={5} />
      <path d="M33 43h6" stroke={pink} strokeWidth="5" />
      <path d="M44 49Q60 42 74 56Q48 81 42 58" fill="#ffbc53" />
      <path d="M52 56Q58 58 62 54" fill="none" stroke="#d97b36" />
    </>
  ),
  mouse: (
    <>
      <path
        d="M56 75C88 93 104 61 88 45Q80 37 89 30"
        strokeWidth="7"
        fill="none"
      />
      <path
        d="M56 75C88 93 104 61 88 45Q80 37 89 30"
        strokeWidth="3.5"
        stroke={pink}
        fill="none"
      />
      <ellipse cx="51" cy="60" rx="24" ry="22" fill="#ab9ac8" />
      <ellipse cx="51" cy="79" rx="12" ry="5" fill={pink} />
      <circle cx="25" cy="34" r="15" fill="#b5a6d3" />
      <path d="M9 64L24 40Q40 27 56 45Q63 75 19 72Z" fill="#baaad9" />
      <circle cx="52" cy="35" r="18" fill="#baaad9" />
      <circle cx="52" cy="35" r="11" fill={pink} stroke="none" />
      <Eye x={28} y={52} r={5} />
      <circle cx="10" cy="64" r="5" />
      <path d="M25 64L39 61M25 68L38 72" fill="none" strokeWidth="2.5" />
    </>
  ),
  barn: (
    <>
      <path d="M12 42L26 20L50 8L74 20L88 42V89H12Z" fill="#dc4944" />
      <path d="M17 46V87M27 46V87M73 46V87M83 46V87" stroke="#b83138" />
      <path
        d="M4 42L20 16L50 4L80 16L96 42L90 48L73 25L50 15L27 25L10 48Z"
        fill="#397292"
      />
      <rect x="40" y="25" width="20" height="16" fill={ink} stroke={pearl} />
      <rect
        x="27"
        y="51"
        width="46"
        height="38"
        fill="#b83138"
        stroke={pearl}
        strokeWidth="5"
      />
      <path d="M28 51L72 89M28 89L72 51" stroke={pearl} strokeWidth="5" />
      <path d="M10 91H90" />
    </>
  ),
  car: (
    <>
      <path
        d="M9 45L21 41Q28 20 54 20Q72 20 82 42Q93 42 95 57V67H6Q2 55 9 45"
        fill={coral}
      />
      <path d="M29 41Q34 27 49 27V41ZM55 27Q68 26 75 41H55Z" fill={sky} />
      <path d="M39 33L42 31M61 31L66 36" stroke="#fff" />
      <path d="M6 53H15M87 53H93" stroke={pearl} strokeWidth="7" />
      <path d="M51 50H57" />
      {wheels}
    </>
  ),
  bus: (
    <>
      <rect x="4" y="19" width="92" height="50" rx="9" fill="#20b798" />
      <path d="M5 51H95V58H5Z" fill={gold} stroke="none" />
      {[10, 32, 50, 68].map((x) => (
        <rect key={x} x={x} y="26" width="16" height="19" rx="3" fill={sky} />
      ))}
      <path
        d="M14 35L18 31M37 36L42 31M55 36L60 31M73 36L78 31"
        stroke="white"
      />
      <path d="M6 59H10" stroke="white" strokeWidth="6" />
      {wheels}
    </>
  ),
  bicycle: (
    <>
      {both(<circle cx="22" cy="65" r="18" fill="none" strokeWidth="6" />)}
      <path
        d="M22 65L34 30H23M32 40L50 65H78L60 40H32M50 65L63 32"
        fill="none"
        strokeWidth="7"
      />
      <path
        d="M22 65L34 30H23M32 40L50 65H78L60 40H32M50 65L63 32"
        fill="none"
        stroke="#ff7246"
        strokeWidth="3.8"
      />
      <circle cx="50" cy="65" r="6" fill={gold} />
      <path d="M50 65L54 74H60M22 30V24H13" fill="none" strokeWidth="4" />
      <rect x="54" y="26" width="19" height="7" rx="3" fill="#554257" />
    </>
  ),
  train: (
    <>
      <path d="M9 42V27H21V42M30 47V33L39 33V47" fill={gold} />
      <rect x="5" y="23" width="20" height="7" rx="2" fill={coral} />
      <rect x="8" y="39" width="46" height="26" rx="9" fill="#3388da" />
      <rect x="44" y="24" width="25" height="42" fill={coral} />
      <rect x="39" y="19" width="35" height="7" rx="3" fill={gold} />
      <rect x="50" y="31" width="13" height="15" rx="2" fill={sky} />
      <path d="M21 41V63M30 41V63M69 59H79" stroke={gold} strokeWidth="5" />
      <path d="M11 59L3 73H69V59Z" fill="#fd694d" />
      <rect x="74" y="34" width="23" height="33" rx="4" fill={mint} />
      <rect x="79" y="40" width="13" height="13" rx="2" fill={pearl} />
      {[23, 39, 58, 85].map((x) => (
        <circle
          key={x}
          cx={x}
          cy="71"
          r={x === 58 ? 11 : 8}
          fill={gold}
          strokeWidth="5"
        />
      ))}
      <path d="M24 72H58" stroke={pearl} strokeWidth="4" />
    </>
  ),
  truck: (
    <>
      <path d="M5 53L17 34H37V68H5Z" fill={blue} />
      <path d="M13 51L21 40H30V51Z" fill={sky} />
      <rect x="38" y="17" width="58" height="50" rx="4" fill={gold} />
      <path
        d="M46 25H87M46 33H87M46 41H87M46 49H87"
        stroke="#df7e25"
        strokeWidth="4"
      />
      <path d="M6 60H11" stroke={pearl} strokeWidth="5" />
      {wheels}
    </>
  ),
  airplane: (
    <g transform="rotate(-17 50 50)">
      <path d="M55 39L31 9H46L77 38" fill={blue} />
      <path
        d="M13 56L4 24H15L32 39H74Q85 39 94 50Q100 63 74 63Q30 63 13 56"
        fill="#fff"
      />
      <path d="M13 56L4 24H15L32 39L24 58Z" fill={coral} />
      <path d="M81 41L74 50H94Z" fill={sky} />
      <path d="M55 57L29 85H47L76 57Z" fill={blue} />
      {[37, 49, 61].map((x) => (
        <circle key={x} cx={x} cy="48" r="3.5" fill="#27679f" stroke="none" />
      ))}
    </g>
  ),
  helicopter: (
    <>
      <path
        d="M25 17H91M58 17V35M49 65V80M71 65V80M31 81H83L91 76"
        fill="none"
        strokeWidth="5"
      />
      <path d="M42 39L9 36L11 47L43 57" fill={gold} />
      <path
        d="M34 47Q34 28 55 28Q80 26 92 50Q97 70 76 70H57Q34 70 34 47"
        fill={coral}
      />
      <path d="M64 30Q80 28 92 51H64Z" fill={sky} />
      <rect x="43" y="36" width="14" height="16" rx="4" fill={sky} />
      <path
        d="M13 28V53M4 40H23"
        strokeWidth="5"
        transform="rotate(34 13 40)"
      />
      <circle cx="13" cy="40" r="6" fill={gold} />
      <path d="M47 60H65" stroke={pearl} strokeWidth="4" />
    </>
  ),
  motorcycle: (
    <>
      {both(<circle cx="22" cy="66" r="14.5" fill="#d3dfea" strokeWidth="8" />)}
      <path
        d="M22 66L42 27H31M47 64L78 66L69 48H38Z"
        fill="#53667b"
        strokeWidth="6"
      />
      <path
        d="M22 66L40 30M49 63L77 66"
        fill="none"
        stroke={gold}
        strokeWidth="3"
      />
      <path
        d="M34 35H47Q56 35 60 44H74L84 36L94 43Q70 54 54 62L39 47L30 47Z"
        fill="#20bca2"
      />
      <path d="M60 42H74L83 36" strokeWidth="7" />
      <path d="M11 50Q24 42 34 53M74 59L91 55" fill="none" strokeWidth="6" />
      <circle cx="31" cy="36" r="7" fill={gold} />
      <circle cx="51" cy="60" r="8" fill="#a2bfd7" />
    </>
  ),
  scooter: (
    <>
      <path
        d="M23 79H72L81 68H91M23 82L31 15H48"
        fill="none"
        strokeWidth="11"
      />
      <path
        d="M23 79H72L81 68H91M23 82L31 15H48"
        fill="none"
        strokeWidth="5.5"
        stroke={coral}
      />
      <path d="M36 15H49" strokeWidth="11" />
      <path d="M37 15H49" strokeWidth="5" stroke={mint} />
      <path d="M18 59H32L30 72H17Z" fill={gold} />
      {both(<circle cx="20" cy="82" r="10" fill={mint} strokeWidth="5" />)}
    </>
  ),
  taxi: (
    <>
      <rect x="39" y="15" width="22" height="12" rx="3" fill={pearl} />
      <path d="M5 49L17 44L30 26H67L80 44L95 47V67H5Z" fill="#ffca14" />
      <path d="M24 44L34 31H47V44ZM53 31H64L73 44H53Z" fill={sky} />
      {[37, 49, 61].map((x) => (
        <path
          key={x}
          transform={`translate(${x} 51)`}
          d="M0 0H6V6H0ZM6 6H12V12H6Z"
          stroke="none"
        />
      ))}
      <path d="M8 54H13M88 54H93" stroke="white" strokeWidth="6" />
      {wheels}
    </>
  ),
  doll: (
    <>
      {both(
        <>
          <path d="M42 77V91M33 52L17 65" strokeWidth="13" />
          <path d="M42 77V91M33 52L17 65" stroke="#ffcc99" strokeWidth="7" />
          <path d="M38 92H43" strokeWidth="8" />
          <path d="M31 19Q1 3 6 40Q22 48 31 19" fill={chestnut} />
          <circle cx="25" cy="20" r="6" fill={gold} />
        </>,
      )}
      <path d="M38 43H62L77 76Q52 87 23 76Z" fill="#ff669a" />
      <path d="M30 71Q50 78 70 71" fill="none" stroke={pearl} strokeWidth="5" />
      <circle cx="50" cy="31" r="24" fill="#ffcc99" />
      <path
        d="M25 29Q22 4 50 5Q76 5 75 29Q59 27 54 17Q49 29 25 29"
        fill={chestnut}
      />
      <Face x={50} y={34} dist={10} />
      <path d="M50 57L39 54V64L50 60L61 64V54Z" fill={gold} />
    </>
  ),
  robot: (
    <>
      <path d="M50 8V25" strokeWidth="5" />
      <circle cx="50" cy="9" r="6" fill={coral} />
      {both(
        <>
          <path d="M38 72V87M30 55L14 67" strokeWidth="13" />
          <path d="M38 72V87M30 55L14 67" stroke={sky} strokeWidth="6" />
          <rect x="23" y="84" width="22" height="10" rx="4" fill={blue} />
          <rect x="11" y="28" width="14" height="14" rx="4" fill={blue} />
          <circle cx="13" cy="70" r="8" fill={coral} />
        </>,
      )}
      <rect x="28" y="44" width="44" height="32" rx="5" fill={blue} />
      <circle cx="40" cy="64" r="6" fill={gold} />
      <circle cx="60" cy="64" r="6" fill={coral} />
      <rect x="18" y="19" width="64" height="33" rx="10" fill="#bbe2fc" />
      <rect x="26" y="26" width="48" height="19" rx="8" />
      <path d="M37 33V38M63 33V38" stroke="#5dffe3" strokeWidth="5" />
      <path
        d="M46 36Q50 42 54 36"
        stroke="white"
        fill="none"
        strokeWidth="2.5"
      />
    </>
  ),
  bear: (
    <>
      {both(
        <>
          <circle cx="25" cy="21" r="15" fill="#cf7236" />
          <circle cx="25" cy="21" r="7" fill="#ffcc88" stroke="none" />
          <path d="M35 50Q23 44 13 55Q-1 72 23 71L36 62" fill="#c67136" />
        </>,
      )}
      <ellipse cx="50" cy="68" rx="26" ry="23" fill="#d98442" />
      <ellipse cx="50" cy="71" rx="14" ry="15" fill="#ffe2b5" stroke="none" />
      {both(
        <>
          <ellipse cx="26" cy="78" rx="14" ry="16" fill="#c67136" />
          <ellipse cx="26" cy="78" rx="8" ry="9" fill="#ffca93" stroke="none" />
        </>,
      )}
      <ellipse cx="50" cy="34" rx="31" ry="25" fill="#e49254" />
      <Eye x={36} y={30} />
      <Eye x={64} y={30} />
      <ellipse cx="50" cy="43" rx="15" ry="11" fill="#ffe2b5" stroke="none" />
      <path d="M45 39H55L50 43Z" />
      <path d="M44 46Q47 50 50 45Q53 50 56 46" fill="none" strokeWidth="2.3" />
      <path d="M50 59L35 53V68L50 62L65 68V53Z" fill={coral} />
    </>
  ),
  puzzle: (
    <g transform="rotate(-10 50 50)">
      <rect x="11" y="11" width="78" height="78" rx="5" fill={gold} />
      <path d="M50 11H84Q89 11 89 16V50H78C81 31 59 33 63 50H50Z" fill={mint} />
      <path
        d="M50 89H16Q11 89 11 84V50H23C20 68 43 67 39 50H50Z"
        fill="#569ff8"
      />
      <path
        d="M50 11V21C69 17 68 42 50 37V50H39C43 67 20 68 23 50H11V16Q11 11 16 11Z"
        fill={coral}
      />
      <path
        d="M89 50V84Q89 89 84 89H50V79C32 83 32 60 50 65V50H63C59 33 81 31 78 50Z"
        fill={gold}
      />
    </g>
  ),
  blocks: (
    <>
      <path d="M6 51L30 40L52 51V88H6Z" fill={blue} />
      <path d="M6 51H52M40 51V88" fill="none" />
      <path d="M22 47L47 13L74 47Z" fill={coral} />
      <path d="M49 88V50H93V88H81V79Q71 59 61 79V88Z" fill={gold} />
      <circle cx="80" cy="34" r="16" fill={mint} />
      <path d="M73 29L77 26M14 61V71" stroke="white" strokeWidth="4" />
    </>
  ),
  drum: (
    <>
      <path d="M11 37V77Q50 96 89 77V37Z" fill="#ff6552" />
      <path
        d="M15 46L27 77L38 50L50 81L62 50L74 77L85 46"
        stroke={pearl}
        strokeWidth="5"
        fill="none"
      />
      <path d="M11 74Q50 90 89 74V82Q50 99 11 82Z" fill={gold} />
      <ellipse cx="50" cy="38" rx="40" ry="13" fill={gold} />
      <ellipse cx="50" cy="33" rx="40" ry="12" fill={pearl} />
      {both(
        <>
          <path d="M9 7L39 31" strokeWidth="7" />
          <path d="M9 7L39 31" stroke={gold} strokeWidth="3" />
          <circle cx="39" cy="31" r="6" fill={gold} />
        </>,
      )}
    </>
  ),
  balloon: (
    <g transform="rotate(12 50 50)">
      <path d="M50 62Q32 70 48 79Q66 88 42 95" fill="none" />
      <path d="M50 55L43 68H57Z" fill={coral} />
      <path d="M50 63C21 57 6 8 50 5C94 8 79 57 50 63" fill="#ff4870" />
      <path d="M33 26Q35 18 44 15" stroke="white" fill="none" strokeWidth="6" />
      <Face y={36} dist={11} />
    </g>
  ),
  top: (
    <g transform="rotate(14 50 50)">
      <path d="M11 46L50 92L89 46Z" fill={blue} />
      <path d="M23 61Q50 73 77 61L67 73Q50 80 33 73Z" fill={gold} />
      <ellipse cx="50" cy="45" rx="40" ry="16" fill={gold} />
      <ellipse cx="50" cy="39" rx="34" ry="13" fill={coral} />
      <rect x="42" y="10" width="16" height="34" rx="5" fill={mint} />
      <path
        d="M11 31Q17 21 27 20M75 66Q92 61 94 54"
        fill="none"
        strokeWidth="4"
      />
    </g>
  ),
  skateboard: (
    <g transform="rotate(-26 50 50)">
      {both(
        <>
          <path d="M28 49V62" strokeWidth="7" />
          <circle cx="28" cy="61" r="10" fill={coral} />
          <circle cx="28" cy="61" r="3" stroke="none" />
        </>,
      )}
      <path d="M5 33L19 39H81L95 33Q102 46 82 52H18Q-2 46 5 33" fill={gold} />
      <path d="M6 33L14 25L24 29H78L87 25L95 33L81 41H19Z" fill={mint} />
      <path d="M40 30L36 39M51 30L47 39" stroke={pearl} strokeWidth="5" />
    </g>
  ),
  whistle: (
    <g transform="rotate(-22 50 50)">
      <circle cx="13" cy="53" r="9" fill="none" strokeWidth="5" />
      <path d="M36 30L44 25H91V47L66 55Q54 88 31 74Z" fill="#ea4f42" />
      <path d="M33 29H91V44H60Q66 75 36 78C5 79 0 30 33 29" fill={coral} />
      <circle cx="35" cy="55" r="16" fill={gold} />
      <path d="M43 30H57V38H43Z" />
      <path d="M28 52L32 48M66 36H81" stroke={pearl} strokeWidth="4" />
      <path d="M84 16V7M74 17L69 10M59 19L52 15" strokeWidth="4" />
    </g>
  ),
};
