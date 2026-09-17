import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Entitlement = {
  member: boolean;
  until: string | null;
  source: string | null;
  status: string | null;
  environment: string | null;
};

const NONE: Entitlement = {
  member: false,
  until: null,
  source: null,
  status: null,
  environment: null,
};

export const getEntitlement = createServerFn({ method: "GET" }).handler(
  async (): Promise<Entitlement> => {
    const { optionalUserId, allowedPaymentEnvironments, isOwnerUserId } = await import(
      "./auth.server"
    );
    const userId = await optionalUserId();
    if (!userId) return NONE;
    if (await isOwnerUserId(userId)) {
      return {
        member: true,
        until: null,
        source: "owner",
        status: "active",
        environment: "live",
      };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any)
      .from("subscriptions")
      .select("current_period_end,source,status,environment")
      .eq("user_id", userId)
      .in("status", ["active", "trialing", "past_due"])
      .in("environment", allowedPaymentEnvironments())
      .gt("current_period_end", new Date().toISOString())
      .order("current_period_end", { ascending: false })
      .limit(1);
    const row = (data ?? [])[0];
    return row
      ? {
          member: true,
          until: row.current_period_end,
          source: row.source,
          status: row.status,
          environment: row.environment,
        }
      : NONE;
  },
);

/** The Solana address memberships are paid to (set as a project secret). */
export const getSolanaPayTo = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ address: string | null; amount: number }> => ({
    address: process.env["SOLANA_RECEIVE_ADDRESS"] ?? null,
    amount: 15,
  }),
);

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

/**
 * Verifies a Solana USDC payment on-chain and grants a 30-day pass.
 * Checks recipient, mint, amount, recency and that the signature is unused.
 */
export const verifySolanaPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ signature: z.string().min(32).max(128) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; until: string } | { error: string }> => {
    const payTo = process.env["SOLANA_RECEIVE_ADDRESS"];
    if (!payTo) return { error: "Wallet payments are not configured yet." };

    const rpc = process.env["SOLANA_RPC_URL"] ?? "https://api.mainnet-beta.solana.com";
    let tx: any;
    try {
      const res = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "getTransaction",
          params: [
            data.signature,
            { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 },
          ],
        }),
      });
      tx = (await res.json())?.result;
    } catch {
      return { error: "Could not reach the Solana network. Try again." };
    }
    if (!tx) return { error: "Transaction not found yet — wait a few seconds and retry." };
    if (tx.meta?.err) return { error: "That transaction failed on-chain." };

    const blockTime = Number(tx.blockTime ?? 0) * 1000;
    if (!blockTime || Date.now() - blockTime > 60 * 60 * 1000) {
      return { error: "That payment is too old to redeem." };
    }

    // Compare the recipient's USDC balance before and after the transaction.
    const pre = (tx.meta?.preTokenBalances ?? []) as any[];
    const post = (tx.meta?.postTokenBalances ?? []) as any[];
    const match = post.find((b) => b.owner === payTo && b.mint === USDC_MINT);
    if (!match) return { error: "That payment did not go to the membership wallet." };
    const before = pre.find((b) => b.accountIndex === match.accountIndex);
    const received =
      Number(match.uiTokenAmount?.uiAmount ?? 0) -
      Number(before?.uiTokenAmount?.uiAmount ?? 0);
    if (received < 14.99) return { error: "The payment amount was less than $15 USDC." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const until = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await (supabaseAdmin as any).from("subscriptions").insert({
      user_id: context.userId,
      source: "solana",
      status: "active",
      current_period_end: until,
      solana_signature: data.signature,
      environment: "live",
    });
    if (error) {
      return { error: "That payment has already been redeemed." };
    }
    return { ok: true, until };
  });
