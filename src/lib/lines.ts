import type { Line } from "@/core/types";

/** Line colours, as on a metro map: told apart at a glance, none of them loud. */
const COLORS = ["#8fb0cc", "#d29a72", "#a3bd9a", "#c99aae", "#ab9fd0", "#86bcb4", "#cf7f74", "#cdb87f"];

/** A goal keeps the colour of its place in the order goals were made. */
export function lineColor(lines: Line[], id: string | null): string | null {
  if (!id) return null;
  const i = [...lines].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).findIndex((l) => l.id === id);
  return i < 0 ? null : COLORS[i % COLORS.length];
}
