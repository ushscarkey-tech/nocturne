import type { Line } from "@/core/types";

/** Line colours, as on a metro map: told apart at a glance on the dark ground. */
const COLORS = ["#4fb3e8", "#f58a4b", "#7ccf6a", "#e87ab0", "#b79bf2", "#4fd0b8", "#f0635f", "#c9b45a"];

/** A goal keeps the colour of its place in the order goals were made. */
export function lineColor(lines: Line[], id: string | null): string | null {
  if (!id) return null;
  const i = [...lines].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).findIndex((l) => l.id === id);
  return i < 0 ? null : COLORS[i % COLORS.length];
}
