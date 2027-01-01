/** Punched holes along the tear line: how far apart, and how big. */
const PITCH = 6.5;
const R = 1.35;

/** The same ragged line every time, so the two halves always match. */
const jag = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 1.7;
};

/**
 * The tear line from top to bottom at `x`, as the end of an SVG path: torn
 * fibres between the holes, and half of each hole bitten out to the left
 * (`bite` 0) or to the right (1).
 */
export function tearLine(x: number, h: number, bite: 0 | 1): string {
  const holes = Math.max(1, Math.round((h - 4) / PITCH));
  const step = h / holes;
  let d = `${x + jag(0)},0`;
  for (let i = 0; i < holes; i++) {
    const c = (i + 0.5) * step;
    const y = i * step;
    if (i) d += `L${(x + jag(i * 2)).toFixed(2)},${y.toFixed(2)}`;
    d += `L${(x + jag(i * 2 + 1) * 0.6).toFixed(2)},${(y + 0.9).toFixed(2)}L${x},${(c - R).toFixed(2)}A${R},${R} 0 0 ${bite} ${x},${(c + R).toFixed(2)}`;
  }
  return `${d}L${x + jag(99)},${h}`;
}
