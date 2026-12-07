// One place that answers "who is calling and what of theirs can they reach",
// for both sign-in (OAuth) callers and personal-API-key callers. OAuth callers
// go through row-level security with their own token; key callers go through
// key-checked database functions. Neither path uses a privileged key.
import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import type { AppContext, MemberSubscription } from "./app-context";
import { supabaseAnon, supabaseForUser } from "./supabase";
import { isOwnerEmail } from "./tokens";

type Ctx = ToolContext<AppContext>;
type AlertConfig = Record<string, string | number | boolean | null | string[]>;

export type AlertRecord = {
  id: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
  kind: string;
  config: AlertConfig | null;
  enabled: boolean;
  last_fired_at: string | null;
};

export type NewAlert = {
  token_a: string;
  token_b: string;
  symbol_a: string;
  symbol_b: string;
  timeframe: string;
  kind: string;
  config: AlertConfig;
  notify_email: boolean;
  notify_telegram: boolean;
};

export interface MemberAccess {
  listAlerts(): Promise<AlertRecord[]>;
  createAlert(alert: NewAlert): Promise<string | null>;
  deleteAlert(id: string): Promise<void>;
}

export type MemberStatus =
  | { signedIn: false }
  | { signedIn: true; owner: boolean; subscription: MemberSubscription | null };

const ALERT_COLUMNS = "id,symbol_a,symbol_b,timeframe,kind,config,enabled,last_fired_at";

function toAlert(row: AlertRecord): AlertRecord {
  return {
    id: row.id,
    symbol_a: row.symbol_a,
    symbol_b: row.symbol_b,
    timeframe: row.timeframe,
    kind: row.kind,
    config: row.config,
    enabled: row.enabled,
    last_fired_at: row.last_fired_at,
  };
}

function fail(error: { message: string } | null): void {
  if (error) throw new ToolError(error.message);
}

async function currentSubscription(supabase: ReturnType<typeof supabaseAnon>): Promise<MemberSubscription | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("status,source,current_period_end")
    .in("status", ["active", "trialing", "past_due"])
    .gt("current_period_end", new Date().toISOString())
    .order("current_period_end", { ascending: false })
    .limit(1);
  fail(error);
  return ((data ?? [])[0] as MemberSubscription | undefined) ?? null;
}

/** Membership facts for the caller; works for non-members too. */
export async function memberStatus(ctx: Ctx): Promise<MemberStatus> {
  const keyCaller = ctx.appContext.keyCaller;
  if (keyCaller) {
    return { signedIn: true, owner: isOwnerEmail(keyCaller.email), subscription: keyCaller.subscription };
  }
  if (!ctx.isAuthenticated()) return { signedIn: false };
  if (isOwnerEmail(ctx.getUserEmail())) return { signedIn: true, owner: true, subscription: null };
  return { signedIn: true, owner: false, subscription: await currentSubscription(supabaseForUser(ctx)) };
}

function keyAccess(key: string): MemberAccess {
  const supabase = supabaseAnon();
  return {
    async listAlerts() {
      const { data, error } = await supabase.rpc("agent_key_list_alerts", { _key: key });
      fail(error);
      return ((data ?? []) as AlertRecord[]).map(toAlert);
    },
    async createAlert(alert) {
      const { data, error } = await supabase.rpc("agent_key_create_alert", {
        _key: key,
        _token_a: alert.token_a,
        _token_b: alert.token_b,
        _symbol_a: alert.symbol_a,
        _symbol_b: alert.symbol_b,
        _timeframe: alert.timeframe,
        _kind: alert.kind,
        _config: alert.config,
        _notify_email: alert.notify_email,
        _notify_telegram: alert.notify_telegram,
      });
      fail(error);
      return typeof data === "string" ? data : null;
    },
    async deleteAlert(id) {
      const { error } = await supabase.rpc("agent_key_delete_alert", { _key: key, _id: id });
      fail(error);
    },
  };
}

function oauthAccess(ctx: Ctx): MemberAccess {
  const supabase = supabaseForUser(ctx);
  return {
    async listAlerts() {
      const { data, error } = await supabase.from("alerts").select(ALERT_COLUMNS).order("created_at", { ascending: false });
      fail(error);
      return ((data ?? []) as AlertRecord[]).map(toAlert);
    },
    async createAlert(alert) {
      const { data, error } = await supabase
        .from("alerts")
        .insert({ user_id: ctx.getUserId(), ...alert })
        .select("id")
        .maybeSingle();
      fail(error);
      return (data as { id: string } | null)?.id ?? null;
    },
    async deleteAlert(id) {
      const { error } = await supabase.from("alerts").delete().eq("id", id);
      fail(error);
    },
  };
}

/**
 * Every tool except `get_membership` is a member feature: requires a signed-in
 * or key-identified account with an active membership (or the owner account).
 */
export async function requireMember(ctx: Ctx): Promise<MemberAccess> {
  const status = await memberStatus(ctx);
  if (!status.signedIn) throw new ToolError("Sign in to TrenchView to use these tools.");
  if (!status.owner && !status.subscription) {
    throw new ToolError(
      "TrenchView AI assistant access is a member feature — subscribe at /pricing ($15/month) to use these tools.",
    );
  }
  const keyCaller = ctx.appContext.keyCaller;
  return keyCaller ? keyAccess(keyCaller.key) : oauthAccess(ctx);
}
