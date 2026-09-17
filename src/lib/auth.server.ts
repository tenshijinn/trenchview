import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";

/** Reads the bearer token on the current request, if any, and returns the user id. */
export async function optionalUserId(): Promise<string | null> {
  try {
    const request = getRequest();
    const header = request?.headers?.get("authorization") ?? "";
    if (!header.startsWith("Bearer ")) return null;
    const token = header.slice(7);
    if (token.split(".").length !== 3) return null;

    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return null;

    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
            h.delete("Authorization");
          }
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data, error } = await client.auth.getClaims(token);
    if (error || !data?.claims?.sub) return null;
    return String(data.claims.sub);
  } catch {
    return null;
  }
}

/**
 * Which payment environments may grant access on this host.
 * Test (sandbox) payments only count on preview/dev hosts; the published
 * site accepts live payments only.
 */
export function allowedPaymentEnvironments(): string[] {
  let host = "";
  try {
    host = new URL(getRequest()?.url ?? "http://localhost").hostname;
  } catch {
    host = "";
  }
  const isPreview =
    host === "localhost" ||
    host.endsWith(".lovableproject.com") ||
    host.endsWith("-dev.lovable.app") ||
    host.startsWith("id-preview--");
  return isPreview ? ["sandbox", "live"] : ["live"];
}

/** Statuses that still grant access (Stripe retries past_due before cancelling). */
const ACTIVE_STATUSES = ["active", "trialing", "past_due"];

/** Accounts that always have full access (owner testing accounts). */
export const OWNER_EMAILS = ["wayneanthony.d@gmail.com"];

export function isOwnerEmail(email: string | null | undefined): boolean {
  return Boolean(email && OWNER_EMAILS.includes(email.trim().toLowerCase()));
}

const ownerCache = new Map<string, boolean>();

/** True when this user id belongs to an owner account. */
export async function isOwnerUserId(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  const cached = ownerCache.get(userId);
  if (cached !== undefined) return cached;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any).auth.admin.getUserById(userId);
    const owner = isOwnerEmail(data?.user?.email ?? null);
    ownerCache.set(userId, owner);
    return owner;
  } catch {
    return false;
  }
}

/** True when the user has a paid membership that has not expired. */
export async function isMember(userId: string | null): Promise<boolean> {
  if (!userId) return false;
  if (await isOwnerUserId(userId)) return true;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any)
      .from("subscriptions")
      .select("id")
      .eq("user_id", userId)
      .in("status", ACTIVE_STATUSES)
      .in("environment", allowedPaymentEnvironments())
      .gt("current_period_end", new Date().toISOString())
      .limit(1);
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

/** Same rule as isMember but without a request context (used by the cron job). */
export async function isMemberForJob(userId: string): Promise<boolean> {
  if (await isOwnerUserId(userId)) return true;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any)
      .from("subscriptions")
      .select("id")
      .eq("user_id", userId)
      .in("status", ACTIVE_STATUSES)
      .gt("current_period_end", new Date().toISOString())
      .limit(1);
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export async function currentEntitlement(): Promise<{ userId: string | null; member: boolean }> {
  const userId = await optionalUserId();
  return { userId, member: await isMember(userId) };
}
