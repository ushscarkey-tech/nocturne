/** What the glass says: one thing large, one small under it. */
export interface Writing {
  big: string;
  small: string;
}

/** How wide a line sets at 1em: Hangul and Han fill their square, figures don't. */
export const setWidth = (s: string) => [...s].reduce((a, c) => a + (/[^\x00-\x7f]/.test(c) ? 0.9 : /[:.\s]/.test(c) ? 0.28 : 0.55), 0);
