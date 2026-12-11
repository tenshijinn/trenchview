import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { createAlert, getWebhook } from "@/lib/alerts.functions";
import { cleanSignals, MAX_ALERT_SIGNALS, SIGNAL_LABELS } from "@/lib/alert-signal";
import { SIGNAL_KEYS, SIGNAL_RULES } from "@/lib/backtest";
import { TIMEFRAMES, type Token } from "@/lib/market";
import { STOP_HELP, type StopAtr } from "@/lib/stop-levels";
import { StopLevelSwitch } from "@/components/StopLevelSwitch";

const CHANNELS_KEY = "tv-alert-channels:v1";
const KINDS: Array<[string, string]> = [
  ["signals", "Indicator signals"],
  ["ratio_move", "Ratio moves by a set %"],
];
const field = "mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2";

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

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[90svh] w-[calc(100%-24px)] max-w-xl gap-0 overflow-y-auto rounded-2xl border-border bg-background p-5">
        <DialogTitle className="text-lg font-bold">Add alert</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">
          {member
            ? "Filled in from your chart. Change anything before you save."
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
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                Token A
                <select value={a} onChange={(e) => setA(e.target.value)} className={field}>
                  {options.map((t) => (
                    <option key={t.id} value={t.id}>{t.symbol.toUpperCase()}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Token B
                <select value={b} onChange={(e) => setB(e.target.value)} className={field}>
                  {options.map((t) => (
                    <option key={t.id} value={t.id}>{t.symbol.toUpperCase()}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Alert type
                <select value={kind} onChange={(e) => setKind(e.target.value)} className={field}>
                  {KINDS.map(([v, label]) => (
                    <option key={v} value={v}>{label}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Timeframe
                <select value={timeframe} onChange={(e) => setTimeframe(e.target.value)} className={field}>
                  {TIMEFRAMES.map((t) => (
                    <option key={t.k} value={t.k}>{t.label}</option>
                  ))}
                </select>
              </label>
              {kind === "ratio_move" && (
                <label className="text-sm">
                  Move of at least (%)
                  <input type="number" min={1} value={pct} onChange={(e) => setPct(Number(e.target.value))} className={field} />
                </label>
              )}
            </div>

            {kind === "signals" && (
              <div className="mt-4 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span>Indicators</span>
                  <span className="text-xs text-muted-foreground">
                    {signals.length} / {MAX_ALERT_SIGNALS} selected
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Alert indicators">
                  {SIGNAL_KEYS.map((k) => {
                    const on = signals.includes(k);
                    return (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={on}
                        disabled={!on && signals.length >= MAX_ALERT_SIGNALS}
                        title={SIGNAL_RULES[k]}
                        onClick={() => setSignals((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))}
                        className={`rounded-full border-2 px-3 py-1.5 font-medium transition-colors disabled:opacity-40 ${
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-panel text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {SIGNAL_LABELS[k] ?? k}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {signals.length > 1
                    ? "You get a buy message only when all selected indicators agree, and an ended message when any of them turns."
                    : "Pick up to 5. With several, you get a buy message only when all of them agree."}
                </p>
                <div className="mt-3">
                  <StopLevelSwitch label="Trailing stop" value={trailingStop} onChange={setTrailingStop} />
                  <p className="mt-1.5 text-xs text-muted-foreground">{STOP_HELP}</p>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={byEmail} onChange={(e) => setByEmail(e.target.checked)} />
                Email me
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={byTelegram} onChange={(e) => setByTelegram(e.target.checked)} />
                Telegram
              </label>
              {hasWebhook && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={byWebhook} onChange={(e) => setByWebhook(e.target.checked)} />
                  Webhook
                </label>
              )}
              {byEmail && (
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="Email address (blank = your sign-in email)"
                  aria-label="Email address"
                  className="min-w-0 flex-1 basis-56 rounded-lg border-2 border-border bg-panel px-3 py-2"
                />
              )}
            </div>
            {error && <p className="mt-3 text-sm text-down">{error}</p>}

            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
              <Link to="/alerts" className="text-muted-foreground hover:text-foreground">
                Manage alerts, Telegram & webhook
              </Link>
              <button
                onClick={() => void submit()}
                disabled={saving}
                className="ml-auto rounded-xl border-2 border-primary bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"
              >
                {saving ? "Saving…" : "Create alert"}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
