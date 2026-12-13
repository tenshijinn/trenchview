import { ArrowDown, ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MEMBERSHIP_MONTHLY_USD,
  OFFER_FEATURES,
  TOTAL_ESTIMATED_WORTH_USD,
} from "@/lib/pricing-offer";

export function MembershipOffer() {
  return (
    <section aria-labelledby="offer-heading" className="mt-10 border-y border-border py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">
            One membership. Your whole rotation workflow.
          </p>
          <h2 id="offer-heading" className="mt-2 text-2xl font-bold">
            More tools. One small monthly price.
          </h2>
        </div>
        <p className="max-w-sm text-sm text-muted-foreground">
          Estimated standalone worth, feature by feature. All included in TrenchView.
        </p>
      </div>
      <div className="mt-6 divide-y divide-border">
        {OFFER_FEATURES.map((feature) => (
          <div key={feature.name} className="grid gap-2 py-5 sm:grid-cols-[1fr_auto] sm:gap-x-8">
            <div>
              <h3 className="flex items-start gap-2 font-semibold">
                <Check className="mt-0.5 size-4 shrink-0 text-up" />
                {feature.name}
              </h3>
              <p className="mt-1 pl-6 text-sm text-muted-foreground">{feature.detail}</p>
              <p className="mt-2 pl-6 text-xs leading-relaxed text-muted-foreground">
                {feature.basis}
                {"source" in feature && (
                  <>
                    {" "}
                    <a
                      href={feature.source}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 underline underline-offset-2"
                    >
                      {feature.sourceName}
                      <ArrowUpRight className="size-3" />
                    </a>
                  </>
                )}
              </p>
            </div>
            <p className="pl-6 font-mono text-sm sm:pl-0 sm:text-right">
              {feature.worth > 0 ? (
                <>
                  Worth <strong className="text-foreground">${feature.worth.toFixed(2)}</strong>
                  <span className="text-muted-foreground">/mo*</span>
                </>
              ) : (
                <span className="font-semibold text-up">Included bonus</span>
              )}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-6 border-t-2 border-primary pt-6">
        <div>
          <p className="text-sm text-muted-foreground">Total estimated standalone worth*</p>
          <p className="mt-1 font-mono text-2xl text-muted-foreground">
            ${TOTAL_ESTIMATED_WORTH_USD.toFixed(2)}
            <span className="text-sm">/month</span>
          </p>
          <p className="mt-4 text-xl font-semibold">
            But you get all this for just{" "}
            <span className="text-primary">${MEMBERSHIP_MONTHLY_USD}/month.</span>
          </p>
        </div>
        <Button asChild size="lg">
          <a href="#membership-checkout">
            Get TrenchView <ArrowDown />
          </a>
        </Button>
      </div>
      <p className="mt-5 text-xs leading-relaxed text-muted-foreground">
        *Our editorial estimates of each feature’s standalone monthly worth, not prices we charge
        separately, a guaranteed saving, or a like-for-like replacement of competitor plans.
        Competitor subscriptions bundle extra capabilities and are not added together. Prices
        checked 13 December 2026; USD unless stated, before taxes. Free alternatives exist.
      </p>
      <aside className="mt-6 border-l-2 border-border pl-4 text-sm text-muted-foreground">
        <h3 className="font-semibold text-foreground">
          Signals for your bot. Execution stays with your platform.
        </h3>
        <p className="mt-2 leading-relaxed">
          3Commas and Coinrule include order execution. TrenchView sends structured signals to your
          configured receiver; it does not execute automated trades or include a paid bot
          subscription. Telegram trading bots use a different model:{" "}
          <a
            className="underline"
            href="https://docs.maestro.trade/monetization"
            target="_blank"
            rel="noopener noreferrer"
          >
            Maestro
          </a>{" "}
          and{" "}
          <a
            className="underline"
            href="https://docs.trojan.com/faqs"
            target="_blank"
            rel="noopener noreferrer"
          >
            Trojan
          </a>{" "}
          document a 1% fee per successful trade. Those fees are not monthly subscription values and
          are excluded from this stack.
        </p>
      </aside>
    </section>
  );
}
