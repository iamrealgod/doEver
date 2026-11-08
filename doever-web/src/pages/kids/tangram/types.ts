export type Point = { x: number; y: number };
export type Piece = Point & { id: number; turn: number; flip: boolean };
export type Board = Piece[];
export type Level = {
  name: string;
  mode: "彩色" | "轮廓" | "剪影";
  targets: Board;
  unit: number;
};
export type State = { index: number; drafts: Board[]; wins: number[] };
export type Picture = { board: Board; unit: number };
