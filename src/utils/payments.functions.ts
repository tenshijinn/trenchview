import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  type StripeEnv,
  createStripeClient,
  getStripeErrorMessage,
} from "@/lib/stripe.server";

type CheckoutSessionResult = { clientSecret: string } | { error: string };

async function resolveOrCreateCustomer(
  stripe: ReturnType<typeof createStripeClient>,
  options: { email?: string | undefined; userId?: string | undefined },
): Promise<string> {
  if (options.userId && !/^[a-zA-Z0-9_-]+$/.test(options.userId)) {
    throw new Error("Invalid userId");
  }
  if (options.userId) {
    const found = await stripe.customers.search({
      query: `metadata['userId']:'${options.userId}'`,
      limit: 1,
    });
    if (found.data.length) return found.data[0]!.id;
  }
  if (options.email) {
    const existing = await stripe.customers.list({ email: options.email, limit: 1 });
    if (existing.data.length) {
      const customer = existing.data[0]!;
      if (options.userId && customer.metadata?.["userId"] !== options.userId) {
        await stripe.customers.update(customer.id, {
          metadata: { ...customer.metadata, userId: options.userId },
        });
      }
      return customer.id;
    }
  }
  const created = await stripe.customers.create({
    ...(options.email && { email: options.email }),
    ...(options.userId && { metadata: { userId: options.userId } }),
  });
  return created.id;
}

/** The referral code that unlocks a 30-day trial plus 10% off for life. */
const REFERRAL_TRIAL_DAYS = 30;
const REFERRAL_PERCENT_OFF = 10;

export const DEFAULT_REFERRAL_CODES = ["CryptoCoinCollectors2026", "BlackFriday2026"];

function referralCodes(): string[] {
  const extra = process.env["REFERRAL_CODE"];
  return extra ? [...new Set([extra, ...DEFAULT_REFERRAL_CODES])] : DEFAULT_REFERRAL_CODES;
}

/** Returns the canonical referral code matching the input, or null. */
export function matchReferralCode(input: string | undefined, codes = referralCodes()): string | null {
  const v = input?.trim().toLowerCase();
  if (!v) return null;
  return codes.find((c) => c.toLowerCase() === v) ?? null;
}

export const validateReferralCode = createServerFn({ method: "POST" })
  .inputValidator((data: { code: string }) => data)
  .handler(
    async ({
      data,
    }): Promise<{ valid: boolean; trialDays: number; percentOff: number }> => ({
      valid: matchReferralCode(data.code) !== null,
      trialDays: REFERRAL_TRIAL_DAYS,
      percentOff: REFERRAL_PERCENT_OFF,
    }),
  );

/** Finds (or creates once) the Stripe promotion code backing the referral code. */
async function resolveReferralPromotionCode(
  stripe: ReturnType<typeof createStripeClient>,
  code: string,
): Promise<string | null> {
  try {
    const existing = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
    if (existing.data.length) return existing.data[0]!.id;

    const coupons = await stripe.coupons.list({ limit: 100 });
    const existingCoupon = coupons.data.find(
      (c) => c.metadata?.["lovable_referral"] === code && c.valid,
    );
    const coupon =
      existingCoupon ??
      (await stripe.coupons.create({
        name: `Referral ${code}`,
        percent_off: REFERRAL_PERCENT_OFF,
        duration: "forever",
        metadata: { lovable_referral: code },
      }));

    const created = await stripe.promotionCodes.create({
      promotion: { type: "coupon", coupon: coupon.id },
      code,
    });
    return created.id;
  } catch {
    return null;
  }
}

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      priceId: string;
      returnUrl: string;
      environment: StripeEnv;
      referralCode?: string;
    }) => {
      if (!/^[a-zA-Z0-9_-]+$/.test(data.priceId)) throw new Error("Invalid priceId");
      return data;
    },
  )
  .handler(async ({ data, context }): Promise<CheckoutSessionResult> => {
    try {
      const { userId, supabase } = context;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const stripe = createStripeClient(data.environment);

      const prices = await stripe.prices.list({ lookup_keys: [data.priceId] });
      if (!prices.data.length) throw new Error("Price not found");
      const stripePrice = prices.data[0]!;

      const customerId = await resolveOrCreateCustomer(stripe, {
        email: user?.email ?? undefined,
        userId,
      });

      const matchedCode = matchReferralCode(data.referralCode);
      const referred = matchedCode !== null;
      const promotionCodeId = matchedCode ? await resolveReferralPromotionCode(stripe, matchedCode) : null;

      const payload: Record<string, unknown> = {
        line_items: [{ price: stripePrice.id, quantity: 1 }],
        mode: "subscription",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        managed_payments: { enabled: true },
        metadata: {
          userId,
          managed_payments: "true",
          ...(referred && { referral_code: matchedCode }),
        },
        subscription_data: {
          metadata: { userId, ...(referred && { referral_code: matchedCode }) },
          ...(referred && { trial_period_days: REFERRAL_TRIAL_DAYS }),
        },
        ...(promotionCodeId && { discounts: [{ promotion_code: promotionCodeId }] }),
      };

      let session;
      try {
        session = await stripe.checkout.sessions.create(payload as any);
      } catch (error) {
        // Some account configurations reject session-level discounts; fall back
        // to attaching the coupon to the subscription instead.
        if (!promotionCodeId) throw error;
        const promo = await stripe.promotionCodes.retrieve(promotionCodeId);
        const couponId =
          typeof promo.promotion?.coupon === "string"
            ? promo.promotion.coupon
            : (promo.promotion?.coupon as { id?: string } | undefined)?.id;
        delete payload["discounts"];
        (payload["subscription_data"] as Record<string, unknown>)["discounts"] = couponId
          ? [{ coupon: couponId }]
          : undefined;
        session = await stripe.checkout.sessions.create(payload as any);
      }

      return { clientSecret: session.client_secret ?? "" };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });

export const createPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { returnUrl?: string; environment: StripeEnv }) => data)
  .handler(async ({ data, context }): Promise<{ url: string } | { error: string }> => {
    const { supabase, userId } = context;
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("provider_customer_id")
      .eq("user_id", userId)
      .eq("environment", data.environment)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const customer = (sub as { provider_customer_id?: string } | null)?.provider_customer_id;
    if (!customer) return { error: "No card subscription found" };
    try {
      const stripe = createStripeClient(data.environment);
      const portal = await stripe.billingPortal.sessions.create({
        customer,
        ...(data.returnUrl && { return_url: data.returnUrl }),
      });
      return { url: portal.url };
    } catch (error) {
      return { error: getStripeErrorMessage(error) };
    }
  });
