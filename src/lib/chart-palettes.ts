export type Palette = {
  k: string;
  label: string;
  up: string;
  down: string;
  line: string;
  line2: string;
};

export const PALETTES: Palette[] = [
  { k: "classic", label: "Classic", up: "#22c55e", down: "#ef4444", line: "#9d6bff", line2: "#e8c4b8" },
  { k: "trench", label: "Trench", up: "#9d6bff", down: "#e8c4b8", line: "#22c55e", line2: "#38bdf8" },
  { k: "ocean", label: "Ocean", up: "#38bdf8", down: "#f472b6", line: "#facc15", line2: "#a78bfa" },
  { k: "mono", label: "Mono", up: "#e7e2dc", down: "#6b6157", line: "#9d6bff", line2: "#8a827a" },
  { k: "solar", label: "Solar", up: "#facc15", down: "#7c3aed", line: "#fb923c", line2: "#22d3ee" },
];

export const paletteFor = (k: string) => PALETTES.find((p) => p.k === k) ?? PALETTES[0]!;

/**
 * Hex mirrors of the CSS design tokens. Canvas and lightweight-charts cannot
 * parse oklch(), so chart internals read these instead of the CSS variables.
 */
export const CHART_THEME = {
  dark: {
    card: "#0b0b0d",
    panel: "#141416",
    border: "#26262b",
    grid: "rgba(255,255,255,0.06)",
    text: "#f3ede7",
    dim: "#8a827a",
  },
  light: {
    card: "#ffffff",
    panel: "#faf7f2",
    border: "#d9cfc2",
    grid: "rgba(0,0,0,0.07)",
    text: "#1a1713",
    dim: "#6b6157",
  },
} as const;
