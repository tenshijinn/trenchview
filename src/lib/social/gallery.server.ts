import type { SupabaseClient } from "@supabase/supabase-js";
import { isOwnerEmail } from "@/lib/auth.server";

export async function loadOwnerScreenshots(auth: Pick<SupabaseClient["auth"], "getUser">) {
  const { data, error } = await auth.getUser();
  if (error || !isOwnerEmail(data.user?.email)) throw new Error("Owner access required");
  const { SHOT_POINTERS } = await import("./feature-shot-pointers");
  return SHOT_POINTERS.map(([file, url]) => ({
    name: file.replace(/\.asset\.json$/, ""),
    topic: file.replace(/-\d+\.jpg\.asset\.json$/, ""),
    url,
  }));
}