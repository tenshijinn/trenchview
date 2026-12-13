import { useEffect, useState } from "react";
import { MembershipOffer } from "@/components/MembershipOffer";
import { PLAN_ROWS } from "@/lib/pricing-offer";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { AuthDialog } from "@/components/AuthDialog";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { SolanaPayButton } from "@/components/SolanaPayButton";
import { getEntitlement, getSolanaPayTo, type Entitlement } from "@/lib/account.functions";
import { createPortalSession, validateReferralCode } from "@/utils/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";

export const Route = createFileRoute("/pricing")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "TrenchView Membership — $15/month" },
      {
        name: "description",
        content:
          "Compare TrenchView’s $15/month membership: ratio charts, backtesting, stoploss, AI agents, webhook alerts, wallet tracking, news and LP pool-price comparisons.",
      },
      { property: "og:title", content: "TrenchView Membership — $15/month" },
      {
        property: "og:description",
        content:
          "Ratio charts, strategy backtests, AI agent tools and webhook signals. Explore the full TrenchView offer for $15/month.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

function PricingPage() {
  const { user, loading } = useAuth();
  const [dialog, setDialog] = useState(false);
  const [ent, setEnt] = useState<Entitlement | null>(null);
  const [payTo, setPayTo] = useState<{ address: string | null; amount: number } | null>(null);
  const [showCard, setShowCard] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);

  async function applyCode() {
    setCodeError(null);
    setCodeBusy(true);
    try {
      const res = await validateReferralCode({ data: { code: codeInput } });
      if (res.valid) {
        setAppliedCode(codeInput.trim());
      } else {
        setAppliedCode(null);
        setCodeError("That code isn’t valid.");
      }
    } catch {
      setCodeError("Couldn’t check that code — try again.");
    } finally {
      setCodeBusy(false);
    }
  }
  const [portalBusy, setPortalBusy] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  async function refresh() {
    try {
      setEnt(await getEntitlement());
    } catch {
      setEnt({ member: false, until: null, source: null, status: null, environment: null });
    }
  }

  async function manageBilling() {
    setPortalError(null);
    setPortalBusy(true);
    try {
      const result = await createPortalSession({
        data: {
          returnUrl: `${window.location.origin}/pricing`,
          environment: getStripeEnvironment(),
        },
      });
      if ("error" in result) throw new Error(result.error);
      window.open(result.url, "_blank", "noopener");
    } catch (e) {
      setPortalError(e instanceof Error ? e.message : "Could not open billing.");
    } finally {
      setPortalBusy(false);
    }
  }

  useEffect(() => {
    if (!loading) void refresh();
  }, [loading, user?.id]);

  useEffect(() => {
    void getSolanaPayTo()
      .then(setPayTo)
      .catch(() => setPayTo(null));
  }, []);

  const member = ent?.member ?? false;

  return (
    <main className="min-h-[100svh] bg-background text-foreground">
      <PaymentTestModeBanner />
      <div className="mx-auto w-full max-w-4xl px-5 py-10">
        <Link to="/app" className="text-sm text-muted-foreground hover:text-foreground">
          ← Back to charts
        </Link>

        <h1 className="mt-5 text-3xl font-bold sm:text-4xl">TrenchView Membership.</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Your charts, research and signals in one place for $15 a month. Pay by card, or with USDC
          from your Solana wallet.
        </p>

        <MembershipOffer />

        <h2 className="mt-10 text-2xl font-bold">Free vs membership</h2>
        <div className="mt-5 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr>
                <th className="bg-panel px-4 py-3 font-semibold">What you get</th>
                <th className="bg-panel/50 px-4 py-3 font-semibold text-muted-foreground">Free</th>
                <th className="bg-primary/15 border-l-2 border-primary px-4 py-3 font-semibold text-primary">
                  Member — $15/mo
                </th>
              </tr>
            </thead>
            <tbody>
              {PLAN_ROWS.map(([label, free, paid]) => (
                <tr key={label} className="border-t border-border">
                  <td className="px-4 py-3">{label}</td>
                  <td className="bg-muted/40 px-4 py-3 text-muted-foreground">{free}</td>
                  <td className="bg-primary/5 border-l-2 border-primary/40 px-4 py-3 font-medium text-foreground">
                    {paid}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          ¹ Sign in to save your tracking list or publish calls. Wallet tracking and news are beta
          features in Tyranno Trenches (Tokens). Availability depends on the asset; membership does
          not create missing history, news or swap routes. LP charts show pool prices, not LP
          investment returns.
        </p>

        <div
          id="membership-checkout"
          className="mt-8 scroll-mt-6 rounded-lg border-2 border-border bg-card p-5"
        >
          {member ? (
            <div>
              <p className="text-lg font-semibold text-up">You’re a member.</p>
              {ent?.source === "owner" ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Owner account — full access, no subscription needed.
                </p>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  {ent?.source === "solana"
                    ? "Wallet pass — access runs until "
                    : ent?.status === "trialing"
                      ? "Free trial — first payment on "
                      : ent?.status === "past_due"
                        ? "Last payment failed, we’re retrying. Access runs until "
                        : "Renews on "}
                  {ent?.until ? new Date(ent.until).toLocaleDateString() : "—"}.
                  {ent?.environment === "sandbox" ? " (test payment)" : ""}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  to="/alerts"
                  className="inline-block rounded-xl border-2 border-border px-4 py-2 text-sm font-semibold hover:border-primary"
                >
                  Set up alerts
                </Link>
                {ent?.source === "owner" ? null : ent?.source === "solana" ? (
                  <span className="self-center text-xs text-muted-foreground">
                    Wallet passes don’t renew automatically — pay again to extend.
                  </span>
                ) : (
                  <button
                    onClick={() => void manageBilling()}
                    disabled={portalBusy}
                    className="rounded-xl border-2 border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-60"
                  >
                    {portalBusy ? "Opening…" : "Manage billing"}
                  </button>
                )}
              </div>
              {portalError ? (
                <p className="mt-2 text-xs text-down">{portalError}</p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  Cancel, change card or get invoices — opens in a new tab.
                </p>
              )}
            </div>
          ) : !user ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Sign in first — it takes one click, no separate signup.
              </p>
              <button
                onClick={() => setDialog(true)}
                className="rounded-xl border-2 border-primary bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
              >
                Sign in
              </button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h2 className="text-base font-semibold">Pay by card</h2>
                <p className="mt-1 text-xs text-muted-foreground">$15 a month, cancel any time.</p>
                {showCard ? (
                  <div className="mt-3">
                    <StripeEmbeddedCheckout referralCode={appliedCode ?? undefined} />
                  </div>
                ) : (
                  <>
                    <div className="mt-3">
                      <label
                        htmlFor="referral"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Have a referral code?
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          id="referral"
                          value={codeInput}
                          onChange={(e) => setCodeInput(e.target.value)}
                          placeholder="Enter code"
                          className="min-w-0 flex-1 rounded-xl border-2 border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => void applyCode()}
                          disabled={codeBusy || !codeInput.trim()}
                          className="rounded-xl border-2 border-border px-3 py-2 text-sm font-semibold hover:border-primary disabled:opacity-50"
                        >
                          {codeBusy ? "…" : "Apply"}
                        </button>
                      </div>
                      {appliedCode ? (
                        <p className="mt-2 text-xs font-medium text-up">
                          Code applied — 30 days free, then 10% off every month.
                        </p>
                      ) : codeError ? (
                        <p className="mt-2 text-xs text-down">{codeError}</p>
                      ) : null}
                    </div>
                    <button
                      onClick={() => setShowCard(true)}
                      className="mt-3 w-full rounded-xl border-2 border-primary bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      {appliedCode ? "Start 30-day free trial" : "Subscribe — $15/month"}
                    </button>
                  </>
                )}
              </div>
              <div>
                <h2 className="text-base font-semibold">Pay with your wallet</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  $15 USDC on Solana for 30 days.
                </p>
                <div className="mt-3">
                  <SolanaPayButton
                    payTo={payTo?.address ?? null}
                    amount={payTo?.amount ?? 15}
                    onPaid={() => void refresh()}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <AuthDialog open={dialog} onClose={() => setDialog(false)} />
    </main>
  );
}
