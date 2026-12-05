// Screenshot library for the private social feed. Every pointer under
// src/assets/social named `<topic>-<nn>.jpg.asset.json` is listed in the
// generated feature-shot-pointers.ts; rerun scripts/gen-feature-shots.mjs after
// uploading a new screenshot and it joins the rotation.
import { TOPICS } from "./topics";
import { SHOT_POINTERS } from "./feature-shot-pointers";

/** Screenshot paths per topic key, in file order. */
export const FEATURE_SHOTS: Record<string, string[]> = {};
for (const [file, url] of SHOT_POINTERS) {
  const topic = /^([a-z0-9-]+)-\d+\./.exec(file)?.[1];
  if (topic && url) (FEATURE_SHOTS[topic] ??= []).push(url);
}

/**
 * The screenshot for a topic on a given day, or null when it has none. A topic
 * comes round once per topic cycle, and each time it does it takes the next
 * screenshot, so the same image is never used twice in a row for a feature.
 */
export function shotFor(topic: string, day: number, variation: number): string | null {
  const shots = FEATURE_SHOTS[topic];
  if (!shots?.length) return null;
  const turn = Math.floor(day / TOPICS.length) + variation;
  return shots[((turn % shots.length) + shots.length) % shots.length] ?? null;
}
