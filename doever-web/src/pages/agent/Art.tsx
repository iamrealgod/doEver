const paths = {
  check: "M4 12l5 5L20 6",
  down: "M6 9l6 6 6-6",
  right: "M9 6l6 6-6 6",
  stop: "M6 6h12v12H6z",
  copy: "M8 8h12v13H8zM4 16V4h12",
  exit: "M10 4H4v16h6M8 12h13m-5-5 5 5-5 5",
  device: "M3 4h18v13H3zM8 21h8m-4-4v4",
  plus: "M12 4v16M4 12h16",
  side: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18",
  box: "M3 4h18v5H3zM5 9v11h14V9m-9 4h4",
  role: "M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 20a8 7 0 0 1 16 0m0-14v5m-2.5-2.5h5",
  chat: "M5 4h14q2 0 2 2v10q0 2-2 2h-9l-5 3v-3q-2 0-2-2V6q0-2 2-2M8 9h8m-8 4h5",
  image:
    "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 17l6-6 4 4 3-3 5 5M16 7v1",
  video: "M3 5h13v14H3zM16 10l5-3v10l-5-3",
  send: "M12 20V4m-7 7 7-7 7 7",
  moon: "M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z",
  close: "M6 6l12 12M6 18 18 6",
  gear: "M4 7h6m4 0h6M4 17h10m4 0h2M10 4v6m6 4v6",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark() {
  return (
    <svg width="94" height="74" viewBox="0 0 114 90" aria-hidden>
      <g transform="translate(9 7) rotate(-9 45 38)">
        <path
          fill="#ff5c00"
          d="M0 36Q0 0 43 0T86 36Q86 69 48 69L21 81L24 67Q0 62 0 36"
        />
        <rect x="12" y="18" width="62" height="32" rx="16" fill="#171615" />
        <path
          stroke="white"
          strokeWidth="6"
          strokeLinecap="round"
          d="M33 31v7m20-7v7"
        />
      </g>
      <path
        fill="currentColor"
        d="M98 0q0 14 14 14-14 0-14 14 0-14-14-14 14 0 14-14M5 56q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7"
      />
    </svg>
  );
}
