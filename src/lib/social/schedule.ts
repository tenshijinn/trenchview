export const SOCIAL_SLOTS = [
  { slot: "feature", hour: 12, minute: 50, variation: 0 },
  { slot: "chart", hour: 17, minute: 50, variation: 1 },
] as const;

export type SocialSlot = (typeof SOCIAL_SLOTS)[number]["slot"];

/** The latest preparation due, including yesterday's evening before 12:50. */
export function socialSlotAt(now: Date): { date: string; slot: SocialSlot } {
  const minute = now.getUTCHours() * 60 + now.getUTCMinutes();
  const date = new Date(now);
  if (minute < 12 * 60 + 50) date.setUTCDate(date.getUTCDate() - 1);
  return {
    date: date.toISOString().slice(0, 10),
    slot: minute >= 12 * 60 + 50 && minute < 17 * 60 + 50 ? "feature" : "chart",
  };
}