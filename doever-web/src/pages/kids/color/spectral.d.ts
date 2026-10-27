declare module "spectral.js" {
  class Color {
    constructor(color: string);
    toString(): string;
    readonly OKLab: [number, number, number];
  }
  const spectral: {
    Color: typeof Color;
    mix: (...inputs: [Color, number][]) => Color;
  };
  export default spectral;
}
