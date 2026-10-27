import { paints } from "./mix";
export function Flask({
  pigment,
  from,
  solved,
}: {
  pigment?: string;
  from?: number;
  solved: boolean;
}) {
  return (
    <svg
      className="lab-flask"
      viewBox="0 0 360 336"
      aria-label={pigment ?? "空瓶"}
      role="img"
    >
      <defs>
        <clipPath id="lab-glass">
          <path d="M144 46V84C9 127 39 306 180 306S351 127 216 84V46Z" />
        </clipPath>
        <linearGradient id="lab-shine" x1="0" x2=".8" y1="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".95" />
          <stop offset=".56" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".95" stopColor="#5badcc" stopOpacity=".32" />
        </linearGradient>
      </defs>
      <ellipse
        cx="180"
        cy="306"
        rx="142"
        ry="19"
        fill="#293148"
        opacity=".13"
      />
      <path
        d="M144 46V84C9 127 39 306 180 306S351 127 216 84V46Z"
        fill="#fbfffd"
        fillOpacity=".76"
        stroke="#395976"
        strokeWidth="6"
      />
      <g clipPath="url(#lab-glass)">
        <path d="M45 0H310V320H45Z" fill="url(#lab-shine)" />
        {pigment && (
          <>
            <path
              fill={pigment}
              d="M0 137 Q52 110 123 141T244 138T381 136V327H0Z"
            />
            <path
              fill="white"
              fillOpacity=".32"
              d="M0 135Q52 92 123 127T244 131T381 126V136Q300 112 244 138T123 141T0 137Z"
            />
            <path
              d="M72 235Q190 335 302 216V310H70Z"
              fill="#211a57"
              opacity=".1"
            />
          </>
        )}
        <g stroke="#fff" strokeLinecap="round" fill="none">
          <path d="M94 179Q100 144 134 121" strokeWidth="14" opacity=".92" />
          <path d="M91 201v3M155 65v15" strokeWidth="9" />
          <path d="M267 244Q255 268 225 279" strokeWidth="9" opacity=".6" />
        </g>
        <path
          d="M260 159h30m-19 16h18m-29 16h30m-19 16h18"
          stroke="#24425d"
          opacity=".53"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <rect
        x="126"
        y="28"
        width="108"
        height="26"
        rx="12"
        fill="#94e7eb"
        stroke="#395976"
        strokeWidth="6"
      />
      <path
        d="M144 37h66"
        stroke="white"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g
        stroke="#332c45"
        strokeWidth="7"
        strokeLinecap="round"
        fill="none"
        style={{ filter: "drop-shadow(0px 1px 1px white)" }}
      >
        {solved ? (
          <path
            d="M117 206q12 -20 24 0M219 206q12 -20 24 0M161 211Q180 249 199 211Z"
            fill="#fc6683"
          />
        ) : (
          <path d="M132 197v10M228 197v10M167 211q13 15 26 0" />
        )}
      </g>
      <path
        d="M116 221h17m94 0h17"
        stroke="#ff998f"
        strokeWidth="10"
        strokeLinecap="round"
      />
      {from !== undefined && (
        <path
          className="lab-drop"
          d="M180 1Q154 35 180 36Q206 35 180 1"
          fill={paints[from][1]}
          stroke="#415574"
          strokeWidth="2"
        />
      )}
      <g fill={solved ? "#ffe229" : "white"}>
        <path d="M46 85l8 21 20 8-20 8-8 22-8-22-20-8 20-8ZM291 49l6 15 16 6-16 6-6 16-6-16-15-6 15-6Z" />
      </g>
    </svg>
  );
}
export function Butterfly({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 180 150" role="img" aria-label={"目标色 " + color}>
      {[1, -1].map((sign) => (
        <g
          key={sign}
          transform={"translate(90 0) scale(" + sign + " 1)"}
          stroke="#3d3a52"
          strokeWidth="4"
          strokeLinecap="round"
        >
          <path
            d="M0 89C81 36 87 152 30 132Q11 128 0 89M0 89C-8 30 67 -3 77 38C92 94 41 98 0 89Z"
            fill={color}
          />
          <path d="M2 73Q4 46 16 38" fill="none" />
          <circle cx="16" cy="37" r="3" />
          <path
            d="M34 50Q41 43 54 41M42 110l3 2"
            strokeWidth="11"
            stroke="white"
            opacity=".65"
          />
        </g>
      ))}
      <rect width="16" height="60" rx="8" x="82" y="62" fill="#3d3a52" />
    </svg>
  );
}
