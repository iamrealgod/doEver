export type Direction = "up" | "right" | "down" | "left";
export type Program = { moves: Direction[]; loops: number };
export type Tile = "S" | "F" | "*" | "#" | "^" | ".";
export type Position = { at: number; stars: number };
export type Step = Position & { blocked?: boolean; done?: boolean };
export type Progress = {
  index: number;
  island: string;
  plans: Program[];
  solved: number[];
};
