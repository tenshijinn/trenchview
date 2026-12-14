import { useState } from "react";
import { ArrowDown, ArrowUpRight, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MEMBERSHIP_MONTHLY_USD, PLAN_ROWS, TOTAL_ESTIMATED_WORTH_USD } from "@/lib/pricing-offer";

const cell = "px-2.5 py-3 align-top sm:px-4";

export function PricingTable() {
  // Tap pins a row open (phones); desktop also opens rows on hover through CSS.
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section aria-labelledby="plans-heading" className="mt-8">
      <h2 id="plans-heading" className="text-2xl font-bold">
        Free vs membership
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className="sm:hidden">Tap</span>
        <span className="max-sm:hidden">Hover over</span> a row for the details.
      </p>
      <div className="mt-4 overflow-hidden rounded-lg border border-border">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <colgroup>
            <col className="w-[40%]" />
            <col className="w-[26%]" />
            <col className="w-[34%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="bg-panel px-2.5 py-3 font-semibold sm:px-4">
                What you get
              </th>
              <th
                scope="col"
                className="bg-panel/50 px-2.5 py-3 font-semibold text-muted-foreground sm:px-4"
              >
                Free
              </th>
              <th
                scope="col"
                className="border-l-2 border-primary bg-primary/15 px-2.5 py-3 font-semibold text-primary sm:px-4"
              >
                Member <span className="whitespace-nowrap">— ${MEMBERSHIP_MONTHLY_USD}/mo</span>
              </th>
            </tr>
          </thead>
          {PLAN_ROWS.map((row, i) => {
            const isOpen = open === row.name;
            const panelId = `plan-detail-${i}`;
            return (
              <tbody key={row.name} className="group border-t border-border">
                <tr
                  onClick={() => setOpen(isOpen ? null : row.name)}
                  className="cursor-pointer transition-colors group-hover:bg-muted/30"
                >
                  <th scope="row" className={`${cell} font-normal`}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-start gap-1.5 text-left"
                    >
                      <span className="min-w-0">
                        {row.name}
                        {row.beta ? (
                          <span className="ml-1.5 inline-block rounded-full bg-primary/15 px-1.5 py-px align-middle text-[10px] font-semibold uppercase text-primary">
                            Beta
                          </span>
                        ) : null}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`ml-auto mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:rotate-180 ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                  </th>
                  <td className={`${cell} bg-muted/40 text-muted-foreground`}>
                    {row.free ?? (
                      <>
                        <X aria-hidden="true" strokeWidth={3} className="size-4 text-destructive" />
                        <span className="sr-only">Not included</span>
                      </>
                    )}
                  </td>
                  <td className={`${cell} border-l-2 border-primary/40 bg-primary/5`}>
                    <span className="font-medium text-foreground">{row.member}</span>
                    <span className="mt-0.5 block font-mono text-[11px] leading-tight text-muted-foreground">
                      {row.worth > 0 ? (
                        <>
                          Worth <strong className="text-primary">${row.worth}/mo</strong>*
                        </>
                      ) : (
                        <strong className="text-up">Bonus</strong>
                      )}
                    </span>
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="p-0">
                    <div
                      id={panelId}
                      className={`grid transition-[grid-template-rows] duration-200 group-hover:grid-rows-[1fr] group-has-[:focus-visible]:grid-rows-[1fr] ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                    >
                      <div className="overflow-hidden">
                        <div className="border-l-2 border-primary px-2.5 pb-3 pt-1 sm:px-4">
                          <p className="text-foreground">{row.detail}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {row.basis}
                            {row.source ? (
                              <>
                                {" "}
                                <a
                                  href={row.source}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline underline-offset-2"
                                >
                                  {row.sourceName}
                                  <ArrowUpRight className="size-3" />
                                </a>
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            );
          })}
        </table>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-5 border-t-2 border-primary pt-5">
        <div>
          <p className="text-sm text-muted-foreground">
            Total estimated standalone worth*{" "}
            <span className="font-mono text-foreground line-through decoration-muted-foreground">
              ${TOTAL_ESTIMATED_WORTH_USD.toFixed(2)}/month
            </span>
          </p>
          <p className="mt-1 text-xl font-semibold">
            But you get all this for just{" "}
            <span className="text-primary">${MEMBERSHIP_MONTHLY_USD}/month.</span>
          </p>
        </div>
        <Button asChild size="lg">
          <a href="#membership-checkout">
            Get TrenchView — ${MEMBERSHIP_MONTHLY_USD}/mo <ArrowDown />
          </a>
        </Button>
      </div>
    </section>
  );
}
