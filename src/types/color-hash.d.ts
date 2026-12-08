declare module "color-hash" {
  export interface ColorHashOptions {
    lightness?: number | number[];
    saturation?: number | number[];
    hue?:
      | number
      | { min: number; max: number }
      | Array<{ min: number; max: number }>;
    hash?: (str: string) => number;
  }

  export default class ColorHash {
    constructor(options?: ColorHashOptions);
    hex(input: string): string;
    rgb(input: string): [number, number, number];
    hsl(input: string): [number, number, number];
  }
}
