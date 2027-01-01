/** Where the glass is in each photograph of the seat, in its own pixels. */
export interface Plate {
  w: number;
  h: number;
  glass: [x0: number, y0: number, x1: number, y1: number];
  /** Which part survives when the photograph is cropped, 0 top to 1 bottom. */
  anchor: number;
}

export const PLATES: { p: Plate; d: Plate } = {
  p: { w: 900, h: 1950, glass: [156, 376, 744, 1028], anchor: 0 },
  d: { w: 2400, h: 1500, glass: [430, 197, 1970, 928], anchor: 0.55 },
};
export const PORTRAIT_BELOW = 4 / 5;
