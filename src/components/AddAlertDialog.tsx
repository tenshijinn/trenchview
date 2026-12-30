import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createAlert, getWebhook } from "@/lib/alerts.functions";
import { cleanSignals, SIGNAL_LABELS } from "@/lib/alert-signal";
import { TIMEFRAMES, type Token } from "@/lib/market";
import { STOP_HELP, STOP_LEVELS, type StopAtr } from "@/lib/stop-levels";
import {
  AlertAssetCard,
  AlertIndicatorPicker,
  alertChoiceClass,
  alertCompactChoiceClass,
} from "@/components/AlertFormControls";

const CHANNELS_KEY = "tv-alert-channels:v1";
const KINDS: Array<[string, string]> = [
  ["signals", "Indicator signals"],
  ["ratio_move", "Ratio moves by a set %"],
];

/** Creates an alert without leaving the chart, starting from the chart's current setup. */
export function AddAlertDialog({
  open,
  onClose,
  member,
  tokenA,
  tokenB,
  tokens,
  timeframe: chartTimeframe,
  active,
  trailingStop: chartTrailingStop,
}: {
  open: boolean;
  onClose: () => void;
  member: boolean;
  tokenA: Token | null;
  tokenB: Token | null;
  tokens: Token[];
  timeframe: string;
  active: string[];
  trailingStop: StopAtr;
}) {
  const save = useServerFn(createAlert);
  const loadWebhook = useServerFn(getWebhook);
  const [byWebhook, setByWebhook] = useState(false);
  const [hasWebhook, setHasWebhook] = useState(false);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [timeframe, setTimeframe] = useState("1d");
  const [kind, setKind] = useState("signals");
  const [signals, setSignals] = useState<string[]>([]);
  const [trailingStop, setTrailingStop] = useState<StopAtr>(0);
  const [pct, setPct] = useState(10);
  const [byEmail, setByEmail] = useState(true);
  const [byTelegram, setByTelegram] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The chart's own tokens come first so pairs outside the main list stay selectable by exact ID.
  const options = useMemo(() => {
    const seen = new Set<string>();
    return [tokenA, tokenB, ...tokens.filter((t) => member || !t.locked)].filter((t): t is Token => {
      if (!t || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }, [tokenA, tokenB, tokens, member]);

  // Snapshot the chart only when the dialog opens, so edits are not overwritten while it is open.
  useEffect(() => {
    if (!open) return;
    setA(tokenA?.id ?? "");
    setB(tokenB?.id ?? "");
    setTimeframe(chartTimeframe);
    setKind("signals");
    setSignals(cleanSignals(active));
    setTrailingStop(chartTrailingStop);
    setError(null);
    let wantsWebhook = false;
    try {
      const saved = JSON.parse(window.localStorage.getItem(CHANNELS_KEY) ?? "null") as {
        email?: unknown;
        telegram?: unknown;
        emailTo?: unknown;
        webhook?: unknown;
      } | null;
      if (saved) {
        setByEmail(saved.email !== false);
        setByTelegram(saved.telegram === true);
        setEmailTo(typeof saved.emailTo === "string" ? saved.emailTo : "");
      }
      wantsWebhook = saved?.webhook === true;
    } catch {
      // Browser storage can be blocked; the defaults still work.
    }
    // The webhook box is offered only once an address is saved on the Alerts page.
    setByWebhook(false);
    if (member) {
      void loadWebhook()
        .then((hook) => {
          setHasWebhook(Boolean(hook));
          setByWebhook(Boolean(hook) && wantsWebhook);
        })
        .catch(() => setHasWebhook(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function submit() {
    setError(null);
    const ta = options.find((t) => t.id === a);
    const tb = options.find((t) => t.id === b);
    if (!ta || !tb || ta.id === tb.id) return setError("Pick two different tokens.");
    if (kind === "signals" && signals.length === 0) return setError("Pick at least one indicator.");
    if (!byEmail && !byTelegram && !byWebhook) return setError("Tick email, Telegram or webhook so we can reach you.");
    setSaving(true);
    const res = await save({
      data: {
        tokenA: ta.id,
        tokenB: tb.id,
        symbolA: ta.symbol,
        symbolB: tb.symbol,
        timeframe,
        kind,
        signals: kind === "signals" ? signals : [],
        trailingStop: kind === "signals" ? trailingStop : 0,
        pct,
        notifyEmail: byEmail,
        notifyTelegram: byTelegram,
        notifyEmailAddress: byEmail && emailTo.trim() ? emailTo.trim() : null,
        notifyWebhook: byWebhook,
      },
    }).catch(() => ({ ok: false, error: "Could not save that alert." }) as { ok: boolean; error?: string });
    setSaving(false);
    if (!res.ok) return setError(res.error ?? "Could not save that alert.");
    try {
      window.localStorage.setItem(
        CHANNELS_KEY,
        JSON.stringify({ email: byEmail, telegram: byTelegram, emailTo: emailTo.trim(), webhook: byWebhook }),
      );
    } catch {
      // Not remembering the channels is harmless.
    }
    toast.success(`Alert created for ${ta.symbol.toUpperCase()} / ${tb.symbol.toUpperCase()}.`);
    onClose();
  }

  const assetA = options.find((t) => t.id === a)?.symbol.toUpperCase() ?? "token A";
  const assetB = options.find((t) => t.id === b)?.symbol.toUpperCase() ?? "token B";
  const destinations = [byTelegram && "Telegram", byEmail && "Email", byWebhook && "Webhook"].filter(Boolean).join(" and ");
  const timeframeLabel = TIMEFRAMES.find((t) => t.k === timeframe)?.label ?? timeframe;
  const summary = kind === "ratio_move"
    ? `Message me${destinations ? ` on ${destinations}` : ""} when $${assetA} / $${assetB} moves by at least ${pct}% on the ${timeframeLabel} chart.`
    : `Message me${destinations ? ` on ${destinations}` : ""} when $${assetA} signals against $${assetB} on the ${timeframeLabel} chart${signals.length ? ` and ${signals.map((k) => SIGNAL_LABELS[k] ?? k).join(" + ")}${signals.length > 1 ? " all agree" : " fires"}` : ""}.`;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-2xl border-border bg-background p-3 sm:p-5">
        <DialogTitle className="pr-8 text-lg font-semibold sm:text-xl">Add alert</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          {member
            ? <><span className="max-sm:hidden">Filled in from your chart. Change anything before you save.</span><span className="sm:hidden">Starts with your current chart settings.</span></>
            : "Membership is $15 a month and includes email and Telegram signal alerts."}
        </DialogDescription>

        {!member ? (
          <Link
            to="/pricing"
            className="mt-5 inline-block w-fit rounded-xl border-2 border-primary bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            See membership
          </Link>
        ) : (
          <div className="mt-3 min-h-0">
            <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
              <div className="min-w-0">
                <div>
                  <h3 className="mb-2 text-[15px] font-medium">Alert type</h3>
                  <div role="group" aria-label="Alert type" className="flex flex-wrap gap-1.5">
                    {KINDS.map(([value, label]) => (
                      <button key={value} type="button" aria-pressed={kind === value} onClick={() => setKind(value)} className={alertCompactChoiceClass}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="mb-2 text-[15px] font-medium">Which pair do you want to watch?</h3>
                  <div className="grid grid-cols-[minmax(0,1fr)_32px_minmax(0,1fr)] items-center gap-2">
                    <AlertAssetCard compact label="Asset A" tokens={options} value={a} onChange={setA} />
                    <button
                      type="button"
                      aria-label="Swap asset A and asset B"
                      className={`${alertCompactChoiceClass} mx-auto grid size-8 place-items-center p-0`}
                      onClick={() => { setA(b); setB(a); }}
                    >
                      <ArrowLeftRight className="size-4" aria-hidden="true" />
                    </button>
                    <AlertAssetCard compact label="Asset B" tokens={options} value={b} onChange={setB} />
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                {kind === "ratio_move" ? (
                  <div>
                    <label htmlFor="add-alert-move" className="mb-2 block text-[15px] font-medium">Move of at least (%)</label>
                    <input
                      id="add-alert-move"
                      type="number"
                      min={1}
                      value={pct}
                      onChange={(e) => setPct(Number(e.target.value))}
                      className="h-10 w-full rounded-[10px] border border-border bg-background px-3.5 text-base"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 lg:block">
                    <AlertIndicatorPicker compact value={signals} onChange={setSignals} />
                    <div className="lg:mt-3">
                      <h3 className="mb-2 text-[15px] font-medium">Trailing stop message</h3>
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trailing stop">
                        <button type="button" aria-pressed={trailingStop === 0} onClick={() => setTrailingStop(0)} className={alertCompactChoiceClass}>Off</button>
                        {STOP_LEVELS.map((level) => (
                          <button
                            type="button"
                            key={level.atr}
                            aria-pressed={trailingStop === level.atr}
                            onClick={() => setTrailingStop(level.atr)}
                            className={alertCompactChoiceClass}
                            title={`${level.atr}× ATR below the close`}
                          >
                            {level.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                        <span className="lg:hidden">Off = none. Tight 1×, Basic 2×, Risky 4× ATR.</span>
                        <span className="max-lg:hidden">{trailingStop === 0 ? "No trailing stop message. " : ""}{STOP_HELP}</span>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
              <div>
                <h3 className="mb-2 text-[15px] font-medium">Check on</h3>
                <div className="grid grid-cols-4 gap-1.5 lg:flex lg:flex-wrap" role="group" aria-label="Timeframe">
                  {TIMEFRAMES.map((t) => (
                    <button key={t.k} type="button" aria-pressed={timeframe === t.k} onClick={() => setTimeframe(t.k)} className={alertCompactChoiceClass}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground"><span className="lg:hidden">Checks every five minutes.</span><span className="max-lg:hidden">We check for new signals every five minutes.</span></p>
              </div>
              <div>
                <h3 className="mb-2 text-[15px] font-medium"><span className="lg:hidden">Notify me</span><span className="max-lg:hidden">Where should we message you?</span></h3>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Delivery channels">
                  <button type="button" aria-pressed={byTelegram} onClick={() => setByTelegram(!byTelegram)} className={alertCompactChoiceClass}>Telegram</button>
                  <button type="button" aria-pressed={byEmail} onClick={() => setByEmail(!byEmail)} className={alertCompactChoiceClass}>Email</button>
                  <button type="button" aria-pressed={byWebhook} disabled={!hasWebhook} onClick={() => setByWebhook(!byWebhook)} className={alertCompactChoiceClass}>Webhook</button>
                </div>
                {!hasWebhook && <p className="mt-1.5 text-xs text-muted-foreground"><span className="lg:hidden">Set up Webhook on Alerts.</span><span className="max-lg:hidden">Save a webhook on the Alerts page to enable Webhook.</span></p>}
              </div>
            </div>

            {byEmail && (
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder="Email address (blank = your sign-in email)"
                aria-label="Email address"
                className="mt-2 h-8 w-full rounded-[10px] border border-border bg-background px-3 text-sm"
              />
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-xs leading-5 text-muted-foreground" aria-live="polite">{summary}</p>
                {error && <p role="alert" className="mt-1.5 text-xs text-down">{error}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/alerts" className="text-xs text-muted-foreground hover:text-foreground">Manage alerts</Link>
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={saving}
                  className={`${alertChoiceClass} min-h-9 border-primary bg-primary font-semibold text-primary-foreground disabled:opacity-60`}
                >
                  {saving ? "Saving…" : "Create alert"}
                </button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
