import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { agentKeyPreview, generateAgentKey, hashAgentKey } from "./mcp/agent-key";

export type AgentKeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
};

const COLUMNS = "id,name,key_prefix,created_at,last_used_at";

export const listAgentKeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AgentKeyRow[]> => {
    const { data, error } = await context.supabase
      .from("agent_api_keys")
      .select(COLUMNS)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Could not load your API keys.");
    return (data ?? []) as AgentKeyRow[];
  });

/** Creates a key and returns it once; only its fingerprint is stored. */
export const createAgentKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name: z.string().trim().min(1).max(40).default("Agent key") }).parse(d))
  .handler(async ({ data, context }): Promise<{ key: string | null; error: string | null }> => {
    const key = generateAgentKey();
    const { error } = await context.supabase.from("agent_api_keys").insert({
      user_id: context.userId,
      name: data.name,
      key_hash: await hashAgentKey(key),
      key_prefix: agentKeyPreview(key),
    });
    if (error) {
      const limit = error.message.includes("up to 5");
      return { key: null, error: limit ? "You can have up to 5 API keys. Revoke one first." : "Could not create a key. Try again." };
    }
    return { key, error: null };
  });

export const revokeAgentKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase.from("agent_api_keys").delete().eq("id", data.id);
    return { ok: !error };
  });
