import { download } from "@/utils/output";
import { height, width, inks, points, vertices, empty, bounds } from "./puzzle";
import type { Picture, Piece } from "./types";

export function Paper({
  piece,
  unit,
  active = false,
}: {
  piece: Piece;
  unit: number;
  active?: boolean;
}) {
  const pts = points(piece, unit);
  const edge = vertices(piece, unit);
  return (
    <g strokeLinejoin="round">
      <polygon
        points={edge}
        fill={inks[piece.id]}
        stroke={active ? "#233e59" : "#fffdf1"}
        strokeWidth={active ? 4 : 2}
      />
      <polygon
        points={[pts[0], pts[1], piece].map((p) => p.x + "," + p.y).join(" ")}
        fill="white"
        opacity=".2"
      />
      <polygon
        points={[pts[0], pts.at(-1)!, piece]
          .map((p) => p.x + "," + p.y)
          .join(" ")}
        fill="#491852"
        opacity=".1"
      />
    </g>
  );
}
export function Token({ piece }: { piece: Piece }) {
  const centered = { ...empty(piece.id), turn: piece.turn, flip: piece.flip };
  const unit = piece.id < 2 ? 26 : piece.id === 6 ? 31 : 43;
  const { left, right, top, bottom } = bounds(points(centered, unit));
  return (
    <svg
      aria-hidden="true"
      viewBox={[
        (left + right) / 2 - 76,
        (top + bottom) / 2 - 55,
        152,
        110,
      ].join(" ")}
    >
      <Paper piece={centered} unit={unit} />
    </svg>
  );
}
export function Mini({ board, unit }: Picture) {
  return (
    <svg viewBox={"0 0 " + width + " " + height} aria-hidden="true">
      {board.map((piece) => (
        <Paper key={piece.id} piece={piece} unit={unit} />
      ))}
    </svg>
  );
}
export function exportArt(
  { board, unit }: Picture,
  report: (msg: string) => void,
) {
  const surface = document.createElement("canvas");
  surface.width = width * 3;
  surface.height = height * 3;
  const ctx = surface.getContext("2d");
  if (!ctx) return report("画纸没准备好，请再试试");
  ctx.scale(3, 3);
  ctx.fillStyle = "#fffdf1";
  ctx.fillRect(0, 0, width, height);
  ctx.lineJoin = "round";
  for (const piece of board) {
    const corners = points(piece, unit);
    const paint = (outline: typeof corners, color: string, border = false) => {
      ctx.beginPath();
      ctx.moveTo(outline[0].x, outline[0].y);
      for (const p of outline.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (border) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fffdf1";
        ctx.stroke();
      }
    };
    paint(corners, inks[piece.id], true);
    paint([corners[0], corners[1], piece], "#ffffff33");
    paint([corners[0], corners.at(-1)!, piece], "#49185219");
  }
  surface.toBlob((blob) =>
    blob ? download(blob, "七巧板.png") : report("下载失败，请再试试"),
  );
}
