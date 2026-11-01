const products = [
  <g stroke="#a62d3f">
    <path
      fill="#ef424d"
      d="M49 27C5 4 1 73 29 88Q37 92 49 87C95 105 106 5 49 27Z"
    />
    <path
      fill="#ff6251"
      stroke="none"
      d="M49 27C5 4 5 68 25 75Q77 85 78 38Q65 20 49 27"
    />
    <path d="M49 36Q54 24 44 13" stroke="#724738" fill="none" strokeWidth="6" />
    <path d="M52 24Q57 5 79 9Q75 29 52 24" fill="#86d743" stroke="#298549" />
    <path d="M28 38q-5 4-5 12" stroke="#ffb39d" strokeWidth="8" />
  </g>,
  <g stroke="#df681a">
    <circle cx="50" cy="56" r="36" fill="#fb9723" />
    <circle cx="46" cy="51" r="30" fill="#ffbd25" stroke="none" />
    <path d="M50 26L57 9" stroke="#724738" strokeWidth="6" />
    <path d="M50 24Q46 5 20 9Q30 31 50 24" fill="#62bd48" stroke="#378d44" />
    <path d="M29 43l-3 6" stroke="#ffed9c" strokeWidth="9" />
    <path d="M61 68h1m7-8h1m-3 14h1" strokeWidth="4" />
  </g>,
  <g stroke="#623698">
    <path
      d="M48 34Q50 0 72 9T78 19T75 14"
      stroke="#41873a"
      fill="none"
      strokeWidth="5"
    />
    <path d="M48 28Q43 6 15 11Q19 32 48 28" fill="#a9dc36" stroke="#438c45" />
    {[
      [52, 79],
      [36, 61],
      [68, 58],
      [52, 55],
      [24, 40],
      [76, 38],
      [50, 35],
    ].map(([x, y]) => (
      <g key={x + "-" + y}>
        <circle cx={x} cy={y} r="15" fill="#9457ce" />
        <circle cx={x - 3} cy={y - 3} r="10" fill="#b374e1" stroke="none" />
        <circle cx={x - 6} cy={y - 5} r="3.7" fill="#f1cfff" stroke="none" />
      </g>
    ))}
  </g>,
  <g stroke="#306f9f">
    <rect x="28" y="6" width="45" height="14" rx="3" fill="#86e3ff" />
    <path fill="#fefdde" d="M28 18H73L84 35V86L69 93H17V35Z" />
    <path fill="#74d6f9" d="M28 18H73L69 35H17ZM17 79H69V93H17Z" />
    <path fill="#379fdb" d="M73 18L84 35V86L69 93V35Z" />
    <path
      d="M43 42Q31 55 31 62A12 12 0 0 0 55 62Q55 55 43 42Z"
      fill="#48bff1"
    />
    <path d="M37 60V63" stroke="white" strokeWidth="4" />
  </g>,
  <g stroke="#ad5424">
    <path
      d="M19 51C-14 20 34-3 68 12C98 20 99 44 88 55V80L72 90H23L19 84Z"
      fill="#ef9941"
    />
    <path
      d="M18 52C-5 40 3 12 40 13C74 12 95 37 72 52V84Q72 90 65 90H24Q18 90 18 84Z"
      fill="#ffc65f"
    />
    <path
      d="M26 47C4 34 26 21 42 22C65 21 82 37 64 47V81H26Z"
      fill="#fff1ad"
      stroke="#e89945"
    />
    <path
      d="M38 70h2M33 43h2M46 35h4M55 65h1"
      strokeWidth="5"
      stroke="#edbe6c"
    />
  </g>,
  <g stroke="#c0552a">
    <path
      d="M35 13H65V24Q85 40 79 59V84Q79 92 71 92H29Q21 92 21 84V59Q15 40 35 24Z"
      fill="#ffbc24"
    />
    <rect
      x="32"
      y="6"
      width="36"
      height="14"
      rx="4"
      stroke="#157b58"
      fill="#42c679"
    />
    <rect x="20" y="40" width="60" height="40" rx="5" fill="#fff6c6" />
    <path stroke="white" strokeWidth="5" d="M29 49v18" />
    <circle cx="52" cy="62" r="12" fill="#ffa215" />
    <path stroke="#58ac4e" strokeWidth="6" d="M52 51l7-5" />
  </g>,
  <g stroke="#307945">
    <path
      d="M59 42Q36 -2 58 8L66 21C86-4 101 10 80 29C109 29 90 52 67 47Z"
      fill="#71ce53"
    />
    <path
      d="M13 86Q32 19 58 32Q80 43 69 58Q48 79 17 92Z"
      fill="#ff8828"
      stroke="#c9501c"
    />
    <path
      d="M28 61L37 67M46 40L51 44M50 70L45 65"
      stroke="#da571c"
      strokeWidth="5"
    />
    <path d="M58 52L61 48" stroke="#ffcb72" strokeWidth="6" />
  </g>,
  <g stroke="#198451">
    <path fill="#7ed748" d="M5 39Q50 16 94 18C103 88 21 121 5 39Z" />
    <path
      fill="#ff6462"
      stroke="#ffe6aa"
      strokeWidth="5"
      d="M10 40L90 21Q82 61 57 68Q26 74 10 40Z"
    />
    <path d="M14 45L89 25" stroke="#ffc0ae" strokeWidth="4" />
    <path
      d="M37 47l-1-2M48 56v-2M61 43l2-2M71 36l1-1"
      stroke="#603130"
      strokeWidth="5"
    />
  </g>,
  <g stroke="#1c7944">
    <path
      d="M43 89L37 64L16 47L28 36L44 49L40 27L59 25L60 46L78 34L82 50L65 66L65 87Z"
      fill="#acdd66"
    />
    <path
      d="M28 57C3 62-1 27 21 24Q25 8 42 15Q61 0 73 23C103 21 98 63 70 54Q49 72 28 57Z"
      fill="#40bd67"
    />
    <path
      d="M23 35Q24 30 30 30M40 25L46 24M61 28L67 31"
      stroke="#a7e562"
      strokeWidth="7"
    />
  </g>,
];

export function Item({ id }: { id: number }) {
  return (
    <svg
      className="mm-item"
      viewBox="0 0 100 100"
      fill="none"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {products[id]}
    </svg>
  );
}

export function Fox() {
  return (
    <svg
      viewBox="0 0 110 110"
      className="mm-fox"
      aria-hidden="true"
      strokeLinejoin="round"
    >
      <path
        d="M8 71L13 48Q0 2 14 6L39 22Q55 17 71 22L96 6Q109 2 97 48L102 71Q58 121 8 71Z"
        stroke="#733b2f"
        strokeWidth="5"
        fill="#f67c30"
      />
      <path
        d="M12 70Q19 51 42 66T68 66Q91 51 98 70Q56 115 12 70"
        fill="#fff4cd"
      />
      <path d="M19 37L16 17L33 29ZM91 37L94 17L77 29Z" fill="#863c2b" />
      <g fill="#53302a">
        <circle cx="35" cy="54" r="5" />
        <circle cx="75" cy="54" r="5" />
        <path d="M48 63Q50 57 62 63Q60 74 55 72Q50 72 48 63" />
      </g>
      <path
        d="M46 73Q55 83 64 73"
        fill="none"
        stroke="#53302a"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M30 34Q31 7 53 7Q77 7 76 34ZM30 34Q52 44 85 34Q80 24 30 34"
        fill="#32b79f"
        stroke="#165e55"
        strokeWidth="4"
      />
      <path d="M50 19H60M55 14V24" stroke="#ffe56b" strokeWidth="5" />
    </svg>
  );
}
