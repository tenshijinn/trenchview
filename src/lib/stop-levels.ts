/** Trailing-stop risk levels: how many ATRs the stop sits below the close. 0 means no stop. */
export type StopAtr = 0 | 1 | 2 | 4;

export const STOP_LEVELS = [
  { atr: 1, key: "tight", label: "Tight" },
  { atr: 2, key: "basic", label: "Basic" },
  { atr: 4, key: "risky", label: "Risky" },
] as const satisfies readonly { atr: StopAtr; key: string; label: string }[];

export const STOP_KEYS = ["off", "tight", "basic", "risky"] as const;

/**
 * Reads a stop setting from any saved or typed form. `true` is the original
 * on/off switch, which was always 1 ATR, so older alerts keep their behaviour.
 */
export function stopAtr(value: unknown): StopAtr {
  if (value === true) return 1;
  const level = STOP_LEVELS.find((l) => l.atr === value || l.key === value);
  return level ? level.atr : 0;
}

/** "Tight", "Basic" or "Risky"; null when the stop is off. */
export const stopLabel = (value: unknown): string | null =>
  STOP_LEVELS.find((l) => l.atr === stopAtr(value))?.label ?? null;

/** Saved form: Tight stays `true` so alerts saved before levels existed and new Tight ones are identical. */
export const stopConfig = (value: unknown): boolean | number => {
  const atr = stopAtr(value);
  return atr === 0 ? false : atr === 1 ? true : atr;
};

export const STOP_HELP =
  "Follows the price up and never moves down; you get an exit message if it is hit. Tight sits 1 ATR (a normal candle's move) below the close, Basic 2 ATR and Risky 4 ATR, so wider levels survive bigger dips.";
