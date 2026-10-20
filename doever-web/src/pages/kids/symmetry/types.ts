export type Point = [x: number, y: number, pressure: number];

export type Stroke = {
  points: Point[];
  ink: string;
  width: number;
};

export type Mode = "mirror" | "rotate" | "kaleidoscope";

export type Drawing = {
  mode: Mode;
  count: number;
  strokes: Stroke[];
  trail?: number;
};

export type Trail = {
  title: string;
  mode: Mode;
  count: number;
  stars: [number, number][];
};
