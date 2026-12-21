// Reads payment facts for the business reports from Stripe (live payments only). Read-only.
import { createStripeClient } from "@/lib/stripe.server";
import type { CodeFact, StripeDay, StripeFacts } from "./rows";

const CAP = 1000;
const dayOf = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
const idOf = (value: unknown): string | null => (typeof value === "string" ? value : value && typeof value === "object" && "id" in value ? String((value as { id: unknown }).id) : null);

async function collect<T>(pages: AsyncIterable<T>): Promise<{ rows: T[]; complete: boolean }> {
  const rows: T[] = [];
  for await (const row of pages) {
    if (rows.length >= CAP) return { rows, complete: false };
    rows.push(row);
  }
  return { rows, complete: true };
}

/** `knownCodes` are codes the site accepts that Stripe may not have seen yet (they are created on first use). */
export async function stripeFacts(knownCodes: string[]): Promise<StripeFacts> {
  const stripe = createStripeClient("live") as any;
  const [charges, subscriptions, invoices, promotions, coupons] = await Promise.all([
    collect<any>(stripe.charges.list({ limit: 100, expand: ["data.balance_transaction"] })),
    collect<any>(stripe.subscriptions.list({ status: "all", limit: 100, expand: ["data.discounts"] })),
    collect<any>(stripe.invoices.list({ status: "paid", limit: 100, expand: ["data.discounts"] })),
    collect<any>(stripe.promotionCodes.list({ limit: 100 })),
    collect<any>(stripe.coupons.list({ limit: 100 })),
  ]);

  const days: Record<string, StripeDay> = {};
  const at = (day: string) => (days[day] ??= { payments: 0, failed: 0, gross: 0, refunds: 0, fees: 0, net: 0, discounts: 0, new_subscriptions: 0, cancelled_subscriptions: 0 });
  const all = { gross: 0, net: 0 };
  for (const charge of charges.rows) {
    const day = at(dayOf(charge.created));
    if (charge.status === "failed") { day.failed += 1; continue; }
    if (charge.status !== "succeeded") continue;
    const amount = (charge.amount ?? 0) / 100;
    const refunded = (charge.amount_refunded ?? 0) / 100;
    const txn = charge.balance_transaction && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
    const fee = txn ? (txn.fee ?? 0) / 100 : 0;
    day.payments += 1; day.gross += amount; day.refunds += refunded; day.fees += fee; day.net += amount - fee - refunded;
    all.gross += amount; all.net += amount - fee - refunded;
  }

  const percentOff = new Map<string, number>(coupons.rows.map((c) => [String(c.id), Number(c.percent_off ?? 0)]));
  const couponOf = (discount: any): string | null => idOf(discount?.coupon) ?? idOf(discount?.source?.coupon);
  const promoOf = (discount: any): string | null => idOf(discount?.promotion_code);
  const expanded = (list: unknown): any[] => (Array.isArray(list) ? list.filter((d) => d && typeof d === "object") : []);

  let mrr = 0, active = 0, trialing = 0;
  const paying = new Set<string>();
  const activeByPromo = new Map<string, number>();
  for (const sub of subscriptions.rows) {
    at(dayOf(sub.created)).new_subscriptions += 1;
    if (sub.canceled_at) at(dayOf(sub.canceled_at)).cancelled_subscriptions += 1;
    const discounts = expanded(sub.discounts);
    if (sub.status === "trialing") trialing += 1;
    if (sub.status === "active" || sub.status === "trialing" || sub.status === "past_due") {
      for (const d of discounts) { const promo = promoOf(d); if (promo) activeByPromo.set(promo, (activeByPromo.get(promo) ?? 0) + 1); }
    }
    if (sub.status !== "active" && sub.status !== "past_due") continue;
    active += 1;
    const customer = idOf(sub.customer);
    if (customer) paying.add(customer);
    const off = Math.min(100, discounts.reduce((sum, d) => sum + (percentOff.get(couponOf(d) ?? "") ?? 0), 0));
    for (const item of sub.items?.data ?? []) {
      const monthly = ((item.price?.unit_amount ?? 0) / 100) * (item.quantity ?? 1) / (item.price?.recurring?.interval === "year" ? 12 : 1);
      mrr += monthly * (1 - off / 100);
    }
  }

  const byPromo = new Map<string, { revenue: number; discounts: number }>();
  for (const invoice of invoices.rows) {
    const discount = (invoice.total_discount_amounts ?? []).reduce((sum: number, d: any) => sum + (d.amount ?? 0), 0) / 100;
    at(dayOf(invoice.status_transitions?.paid_at ?? invoice.created)).discounts += discount;
    const promo = expanded(invoice.discounts).map(promoOf).find(Boolean);
    if (promo) {
      const entry = byPromo.get(promo) ?? { revenue: 0, discounts: 0 };
      entry.revenue += (invoice.amount_paid ?? 0) / 100;
      entry.discounts += discount;
      byPromo.set(promo, entry);
    }
  }

  const now = Date.now() / 1000;
  const codes: CodeFact[] = promotions.rows.map((p) => {
    const coupon = idOf(p.coupon) ?? idOf(p.promotion?.coupon);
    const expired = p.expires_at != null && p.expires_at < now;
    return {
      code: String(p.code), status: expired ? "Expired" : p.active ? "Active" : "Inactive",
      percent_off: coupon ? percentOff.get(coupon) ?? null : null,
      created: p.created ? dayOf(p.created) : null, expires: p.expires_at ? dayOf(p.expires_at) : null,
      redemptions: Number(p.times_redeemed ?? 0), active_subscriptions: activeByPromo.get(String(p.id)) ?? 0,
      revenue: byPromo.get(String(p.id))?.revenue ?? 0, discounts: byPromo.get(String(p.id))?.discounts ?? 0,
    };
  });
  for (const code of knownCodes) {
    if (!codes.some((c) => c.code.toLowerCase() === code.toLowerCase())) {
      codes.push({ code, status: "Active (not used yet)", percent_off: null, created: null, expires: null, redemptions: 0, active_subscriptions: 0, revenue: 0, discounts: 0 });
    }
  }

  return { days, mrr, active, trialing, paying: paying.size, all_time: charges.complete ? all : null, codes };
}
