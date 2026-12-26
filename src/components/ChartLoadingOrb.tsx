import { ThinkingOrb } from "thinking-orbs";
import { macArrow } from "@/lib/orb-cursor";

export function ChartLoadingOrb({ color, dark, label }: { color: string; dark: boolean; label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex max-w-full items-center gap-3 rounded-full border border-border bg-panel/95 py-2 pl-2 pr-5 text-left shadow-panel max-sm:gap-2 max-sm:pr-4">
      <ThinkingOrb
        state="solving"
        size={64}
        color={color}
        theme={dark ? "dark" : "light"}
        gravity={{ sprite: macArrow }}
        aria-label="Solving"
        className="shrink-0"
      />
      <span className="min-w-0 text-sm text-muted-foreground">{label}</span>
    </div>
  );
}
