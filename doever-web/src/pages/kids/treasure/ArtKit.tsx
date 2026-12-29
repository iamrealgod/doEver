import type { ReactNode } from "react";

export const ink = "#412f46",
  pearl = "#fff9df",
  gold = "#ffbf32",
  coral = "#ff5943",
  mint = "#19cba9";
export const both = (draw: ReactNode) =>
  [1, -1].map((d) => (
    <g key={d} transform={d === 1 ? "" : "translate(100) scale(-1 1)"}>
      {draw}
    </g>
  ));
export function Eye({ x, y, r = 4 }: { x: number; y: number; r?: number }) {
  return (
    <g stroke="none">
      <circle cx={x} cy={y} r={r} fill={ink} />
      <circle cx={x - 0.24 * r} cy={y - r * 0.33} r={r / 3.4} fill="#fff" />
    </g>
  );
}
export function Face({
  x = 50,
  y = 50,
  dist = 13,
}: {
  x?: number;
  y?: number;
  dist?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Eye x={-dist} y={0} />
      <Eye x={dist} y={0} />
      <path d="M-4 5q4 6 8 0" fill="none" strokeWidth="2.6" />
      <path
        d={`M${-dist - 6} 6h5m${dist * 2 + 2} 0h5`}
        stroke="#fa9380"
        strokeWidth="4"
      />
    </g>
  );
}
