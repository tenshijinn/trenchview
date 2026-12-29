import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  createAlert,
  deleteAlert,
  getAlertRunStatus,
  getTelegramLink,
  getWebhook,
  listAlerts,
  listDeliveries,
  regenerateTelegramCode,
  removeWebhook,
  saveWebhook,
  sendTestAlert,
  unlinkTelegram,
  type AlertRow,
  type DeliveryRow,
  type WebhookInfo,
} from "@/lib/alerts.functions";
import { getEntitlement } from "@/lib/account.functions";
import { getMarketTokens } from "@/lib/market.functions";
import { TIMEFRAMES, TF_WORDS, type Token } from "@/lib/market";
import { alertLabel, SIGNAL_LABELS } from "@/lib/alert-signal";
import { STOP_HELP, STOP_LEVELS, type StopAtr } from "@/lib/stop-levels";
import { AlertAssetCard, AlertIndicatorPicker, alertChoiceClass } from "@/components/AlertFormControls";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { z } from "zod";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/alerts")({
  staticData: { sitemap: false },
  validateSearch: z.object({ connection: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Signal alerts — TrenchView" },
      {
        name: "description",
        content:
          "Get an email, Telegram message or webhook call when a TrenchView indicator signal fires on your token pairing.",
      },
      { property: "og:title", content: "Signal alerts — TrenchView" },
      {
        property: "og:description",
        content: "Email or Telegram alerts when your indicator signals fire.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AlertsPage,
});

const KINDS: Array<[string, string]> = [
  ["signals", "Indicator signals"],
  ["trending_runner", "Trending runner"],
  ["ratio_move", "Ratio moves by a set %"],
];

function when(iso: string | null): string {
  if (!iso) return "never";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return new Date(iso).toLocaleDateString();
}

type TgState = { code: string; linked: boolean; muted: boolean; bot: string | null };

function AlertsPage() {
  const { connection } = Route.useSearch();
  const connectionTab = ["telegram", "webhook", "email"].includes(connection ?? "") ? connection! : "telegram";
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [notificationsExpanded, setNotificationsExpanded] = useState(false);
  const create = useServerFn(createAlert);
  const createMutation = useMutation({ mutationFn: create });
  const { user, loading, revision } = useAuth();
  const [member, setMember] = useState<boolean | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [tg, setTg] = useState<TgState | null>(null);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [runStatus, setRunStatus] = useState<{ at: string | null; checked: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testNote, setTestNote] = useState<string | null>(null);

  const [tokenA, setTokenA] = useState("");
  const [tokenB, setTokenB] = useState("");
  const [timeframe, setTimeframe] = useState("1d");
  const [kind, setKind] = useState("signals");
  const [signals, setSignals] = useState<string[]>(["ema"]);
  const [trailingStop, setTrailingStop] = useState<StopAtr>(0);
  const [pct, setPct] = useState(10);
  const [byEmail, setByEmail] = useState(true);
  const [byTelegram, setByTelegram] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [byWebhook, setByWebhook] = useState(false);
  const [hook, setHook] = useState<WebhookInfo>(null);
  const [hookUrl, setHookUrl] = useState("");
  const [hookSecret, setHookSecret] = useState("");
  const [hookNote, setHookNote] = useState<string | null>(null);
  const [hookBusy, setHookBusy] = useState(false);

  const refreshWebhook = useCallback(async () => {
    const res = await getWebhook().catch(() => null);
    setHook(res);
    setHookUrl(res?.url ?? "");
    if (!res) setByWebhook(false);
  }, []);

  const reload = useCallback(async () => {
    const [a, d, r] = await Promise.all([
      listAlerts().catch(() => [] as AlertRow[]),
      listDeliveries().catch(() => [] as DeliveryRow[]),
      getAlertRunStatus().catch(() => null),
    ]);
    setAlerts(a);
    setDeliveries(d);
    setRunStatus(r);
  }, []);

  const refreshTelegram = useCallback(async () => {
    const res = await getTelegramLink().catch(() => null);
    if (res) setTg(res as TgState);
  }, []);

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    setMember(null);
    setAlerts([]);
    setDeliveries([]);
    setTokens([]);
    setTg(null);
    setHook(null);
    setHookUrl("");
    setHookSecret("");
    void (async () => {
      const ent = await getEntitlement().catch(() => null);
      if (cancelled) return;
      setMember(ent?.member ?? false);
      if (!ent?.member) return;
      await reload();
      void refreshTelegram();
      void refreshWebhook();
      const res = await getMarketTokens().catch(() => null);
      if (cancelled) return;
      if (res) {
        const all = [...(res.gainers ?? []), ...(res.rest ?? [])].filter((t) => !t.locked);
        setTokens(all);
        setTokenA((v) => v || all[0]?.id || "");
        setTokenB((v) => v || all[1]?.id || "");
      }
    })();
    return () => { cancelled = true; };
  }, [reload, refreshTelegram, refreshWebhook, loading, user?.id, revision]);

  // Coming back from Telegram should flip the status without a manual reload.
  useEffect(() => {
    const onFocus = () => {
      void refreshTelegram();
      void reload();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshTelegram, reload]);

  if (member === null) {
    return <main className="p-8 text-muted-foreground">Loading…</main>;
  }

  if (!member) {
    return (
      <main className="mx-auto max-w-2xl p-8">
        <h1 className="text-2xl font-bold">Alerts are for members</h1>
        <p className="mt-2 text-muted-foreground">
          Membership is $15 a month and includes email and Telegram signal alerts.
        </p>
        <Link
          to="/pricing"
          className="mt-5 inline-block rounded-xl border-2 border-primary bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          See membership
        </Link>
      </main>
    );
  }

  async function submit() {
    setError(null);
    const a = tokens.find((t) => t.id === tokenA);
    const b = tokens.find((t) => t.id === tokenB);
    if (!b || (kind !== "trending_runner" && (!a || a.id === b.id))) {
      setError("Pick two different tokens.");
      return;
    }
    if (kind !== "ratio_move" && signals.length === 0) {
      setError("Pick at least one indicator.");
      return;
    }
    setSaving(true);
    const res = await createMutation.mutateAsync({
      data: {
        tokenA: kind === "trending_runner" ? "trending:leader" : a!.id,
        tokenB: b.id,
        symbolA: kind === "trending_runner" ? "RUNNER" : a!.symbol,
        symbolB: b.symbol,
        timeframe,
        kind,
        signals: kind !== "ratio_move" ? signals : [],
        trailingStop: kind !== "ratio_move" ? trailingStop : 0,
        pct,
        notifyEmail: byEmail,
        notifyTelegram: byTelegram,
        notifyEmailAddress: byEmail && emailTo.trim() ? emailTo.trim() : null,
        notifyWebhook: byWebhook,
      },
    }).catch(() => ({ ok: false, error: "Could not save that alert. Please try again." }));
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save that alert.");
      return;
    }
    await reload();
  }

  async function runTest() {
    setTesting(true);
    setTestNote(null);
    const res = await sendTestAlert({
      data: {
        email: byEmail,
        telegram: byTelegram,
        webhook: byWebhook,
        emailTo: byEmail && emailTo.trim() ? emailTo.trim() : null,
      },
    }).catch(() => null);
    setTesting(false);
    if (!res || res.results.length === 0) {
      setTestNote("Tick email, Telegram or webhook first.");
    } else {
      setTestNote(
        res.results
          .map((r) => `${r.channel}: ${r.ok ? "sent" : (r.detail ?? "failed")}`)
          .join(" · "),
      );
    }
    await reload();
  }

  async function saveHook() {
    setHookBusy(true);
    setHookNote(null);
    const res = await saveWebhook({
      data: { url: hookUrl, secret: hookSecret.trim() || null },
    }).catch(() => ({ ok: false, error: "Check the address, and use a signing secret of at least 8 characters." }));
    setHookBusy(false);
    if (!res.ok) return setHookNote(res.error ?? "Could not save that webhook address.");
    setHookSecret("");
    setHookNote("Saved. Send a test to check your receiver gets it.");
    await refreshWebhook();
  }

  async function testHook() {
    setHookBusy(true);
    setHookNote(null);
    const res = await sendTestAlert({ data: { email: false, telegram: false, webhook: true } }).catch(() => null);
    setHookBusy(false);
    const result = res?.results[0];
    setHookNote(result?.ok ? "Test sent — your receiver accepted it." : (result?.detail ?? "The test could not be sent."));
    await reload();
  }

  const assetA = tokens.find(t => t.id === tokenA)?.symbol.toUpperCase() ?? "token A";
  const assetB = tokens.find(t => t.id === tokenB)?.symbol.toUpperCase() ?? "your holding";
  const destinations = [byTelegram && "Telegram", byEmail && "Email", byWebhook && "Webhook"].filter(Boolean).join(" and ");
  const summary = kind === "trending_runner"
    ? `Message me${destinations ? ` on ${destinations}` : ""} when a leading runner qualifies against my tracked holding, starting with $${assetB}, on the ${TIMEFRAMES.find(t => t.k === timeframe)?.label} chart.`
    : kind === "ratio_move"
      ? `Message me${destinations ? ` on ${destinations}` : ""} when $${assetA} / $${assetB} moves by at least ${pct}% on the ${TIMEFRAMES.find(t => t.k === timeframe)?.label} chart.`
      : `Message me${destinations ? ` on ${destinations}` : ""} when $${assetA} signals against $${assetB} on the ${TIMEFRAMES.find(t => t.k === timeframe)?.label} chart${signals.length ? ` and ${signals.map(k => SIGNAL_LABELS[k] ?? k).join(" + ")}${signals.length > 1 ? " all agree" : " fires"}` : ""}.`;
  const tgDeepLink = tg?.bot ? `https://t.me/${tg.bot}?start=${tg.code}` : null;

  return (
    <main className="mx-auto w-full max-w-[800px] px-4 py-10 sm:px-5">
      <Link to="/app" className="text-sm text-muted-foreground hover:text-foreground">
        ← Back to charts
      </Link>
      <h1 className="mt-5 text-3xl font-semibold">Signal alerts</h1>
      <p className="mt-1 text-muted-foreground">
        We check your pairs every few minutes and message you when a signal fires.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Last check {when(runStatus?.at ?? null)}
        {runStatus?.at ? ` · ${runStatus.checked} alert${runStatus.checked === 1 ? "" : "s"} looked at` : ""}
      </p>

      <section aria-labelledby="new-alert-heading" className="mt-6 rounded-2xl border border-border bg-background p-4 sm:p-6">
        <h2 id="new-alert-heading" className="mb-6 text-xl font-semibold">New alert</h2>
        <div className="mb-7">
          <h3 className="mb-3 text-[17px] font-medium">Alert type</h3>
          <div role="group" aria-label="Alert type" className="flex flex-wrap gap-2">
            {KINDS.map(([v, label]) => <button type="button" key={v} aria-pressed={kind === v} onClick={() => setKind(v)} className={alertChoiceClass}>{label}</button>)}
          </div>
        </div>
        <div className="mb-7">
          <h3 className="mb-3 text-[17px] font-medium">{kind === "trending_runner" ? "What do you currently hold?" : "Which pair do you want to watch?"}</h3>
          <div className={kind === "trending_runner" ? "" : "grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)]"}>
            {kind !== "trending_runner" && <>
              <AlertAssetCard label="Asset A" tokens={tokens} value={tokenA} onChange={setTokenA} />
              <button type="button" aria-label="Swap asset A and asset B" className={`${alertChoiceClass} mx-auto grid size-11 place-items-center p-0`} onClick={() => { setTokenA(tokenB); setTokenB(tokenA); }}><ArrowLeftRight className="size-5" aria-hidden="true" /></button>
            </>}
            <AlertAssetCard label={kind === "trending_runner" ? "Starting holding" : "Asset B"} tokens={tokens.filter(t => kind !== "trending_runner" || (!t.id.startsWith("hl:") && !t.id.startsWith("lp:")))} value={tokenB} onChange={setTokenB} />
          </div>
          {kind === "trending_runner" && <p className="mt-3 text-sm leading-6 text-muted-foreground">Rotate from your current holding into the next leading runner only when it is rising against your holding and all selected indicators agree. Stops and indicator exits look for a replacement runner, never automatically USDC. If none qualifies, keep the current holding. Hermes must confirm each completed swap before another rotation.</p>}
        </div>
        {kind === "ratio_move" ? <div className="mb-7">
          <label htmlFor="alert-move" className="mb-3 block text-[17px] font-medium">Move of at least (%)</label>
          <input id="alert-move" type="number" min={1} value={pct} onChange={e => setPct(Number(e.target.value))} className="h-11 w-full rounded-[10px] border border-border bg-background px-3.5 text-base" />
        </div> : <>
          <div className="mb-7"><AlertIndicatorPicker value={signals} onChange={setSignals} /></div>
          <div className="mb-7">
            <h3 className="mb-3 text-[17px] font-medium">Trailing stop message</h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Trailing stop">
              <button type="button" aria-pressed={trailingStop === 0} onClick={() => setTrailingStop(0)} className={alertChoiceClass}>Off</button>
              {STOP_LEVELS.map(level => <button type="button" key={level.atr} aria-pressed={trailingStop === level.atr} onClick={() => setTrailingStop(level.atr)} className={alertChoiceClass} title={`${level.atr}× ATR below the close`}>{level.label}</button>)}
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{trailingStop === 0 ? "No trailing stop message. " : ""}{STOP_HELP}</p>
          </div>
        </>}
        <div className="mb-7">
          <h3 className="mb-3 text-[17px] font-medium">Check on</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Timeframe">
            {TIMEFRAMES.map(t => <button type="button" key={t.k} aria-pressed={timeframe === t.k} onClick={() => setTimeframe(t.k)} className={alertChoiceClass}>{t.label}</button>)}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{kind === "trending_runner" ? "This is the closed candle used for confirmation. The leaderboard ranks rolling 24-hour gains; checks run every five minutes." : "Choose the chart timeframe. We check for new signals every five minutes."}</p>
        </div>
        <div className="mb-7">
          <h3 className="mb-3 text-[17px] font-medium">Where should we message you?</h3>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Delivery channels">
            <button type="button" aria-pressed={byTelegram} onClick={() => setByTelegram(!byTelegram)} className={alertChoiceClass}>Telegram</button>
            <button type="button" aria-pressed={byEmail} onClick={() => setByEmail(!byEmail)} className={alertChoiceClass}>Email</button>
            <button type="button" aria-pressed={byWebhook} disabled={!hook} onClick={() => setByWebhook(!byWebhook)} className={alertChoiceClass}>Webhook</button>
          </div>
          {!hook && <p className="mt-2 text-sm text-muted-foreground">Add a webhook address below to enable Webhook.</p>}
          {byEmail && <p className="mt-2 text-sm text-muted-foreground">Email goes to {emailTo.trim() || "your sign-in email"}. Choose an optional different address in Connections below.</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
          <div className="min-w-0 flex-[1_1_320px]">
            <p className="text-sm leading-6 text-muted-foreground" aria-live="polite">{summary}</p>
            {error && <p role="alert" className="mt-2 text-sm text-down">{error}</p>}
            {testNote && <p role="status" className="mt-2 text-sm text-muted-foreground">{testNote}</p>}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" onClick={() => void runTest()} disabled={testing} className={`${alertChoiceClass} max-sm:flex-1`}>{testing ? "Sending…" : "Send test notification"}</button>
            <button type="button" onClick={() => void submit()} disabled={saving} className="min-h-11 rounded-[10px] border border-primary bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60 max-sm:w-full">{saving ? "Saving…" : "Create alert"}</button>
          </div>
        </div>
      </section>

      <section aria-labelledby="connections-heading" className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 id="connections-heading" className="text-base font-semibold">Connections</h2>
        <Tabs activationMode="manual" value={connectionTab} className="mt-4">
          <TabsList aria-label="Connection channels" className="grid h-11 w-full grid-cols-3">
            <TabsTrigger value="telegram" asChild><Link to="/alerts" search={{ connection: "telegram" }} replace resetScroll={false}>Telegram</Link></TabsTrigger>
            <TabsTrigger value="webhook" asChild><Link to="/alerts" search={{ connection: "webhook" }} replace resetScroll={false}>Webhook</Link></TabsTrigger>
            <TabsTrigger value="email" asChild><Link to="/alerts" search={{ connection: "email" }} replace resetScroll={false}>Email</Link></TabsTrigger>
          </TabsList>
          <TabsContent value="telegram" className="pt-3">
        {tg === null ? (
          <p className="mt-2 text-sm text-muted-foreground">Checking…</p>
        ) : tg.linked ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-up/15 px-3 py-1 text-up">Linked</span>
            {tg.muted && <span className="text-muted-foreground">Muted — send /unmute to the bot</span>}
            <button
              onClick={async () => {
                await unlinkTelegram();
                await refreshTelegram();
              }}
              className="ml-auto text-muted-foreground hover:text-down"
            >
              Unlink
            </button>
          </div>
        ) : (
          <div className="mt-2 space-y-3 text-sm">
            <p className="text-muted-foreground">
              Not linked yet. Send the code <strong className="text-foreground">{tg.code}</strong> to{" "}
              {tg.bot ? `@${tg.bot}` : "our Telegram bot"} — or tap the button and Telegram fills it in
              for you.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {tgDeepLink && (
                <a
                  href={tgDeepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border-2 border-primary bg-primary px-4 py-2 font-semibold text-primary-foreground"
                >
                  Open Telegram and link
                </a>
              )}
              <button
                onClick={async () => {
                  await regenerateTelegramCode();
                  await refreshTelegram();
                }}
                className="rounded-xl border-2 border-border px-3 py-2"
              >
                Get a new code
              </button>
              <button
                onClick={() => void refreshTelegram()}
                className="text-muted-foreground hover:text-foreground"
              >
                Check again
              </button>
            </div>
          </div>
        )}
          </TabsContent>
          <TabsContent value="webhook" className="pt-3">
        <div className="flex flex-wrap items-center gap-3">
          {hook && (
            <span className="rounded-full bg-up/15 px-3 py-1 text-sm text-up">
              {hook.hasSecret ? "Saved · signed" : "Saved · unsigned"}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          For AI agents and trading bots. When an alert fires, TrenchView posts the full signal (pair, timeframe,
          indicators, prices, trailing stop and backtest figures) to your address, so your agent only wakes when
          something happens.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            Webhook address
            <input
              type="url"
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
              placeholder="https://your-agent.example.com/webhook/trenchview"
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Signing secret (optional)
            <input
              type="password"
              autoComplete="off"
              value={hookSecret}
              onChange={(e) => setHookSecret(e.target.value)}
              placeholder={hook?.hasSecret ? "Leave blank to keep the saved secret" : "The secret your receiver gave you"}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <button
            onClick={() => void saveHook()}
            disabled={hookBusy || !hookUrl.trim()}
            className="rounded-xl border-2 border-primary bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"
          >
            {hookBusy ? "Working…" : "Save webhook"}
          </button>
          {hook && (
            <>
              <button
                onClick={() => void testHook()}
                disabled={hookBusy}
                className="rounded-xl border-2 border-border px-3 py-2 font-medium disabled:opacity-60"
              >
                Send test
              </button>
              <button
                onClick={async () => {
                  await removeWebhook();
                  setHookNote("Webhook removed.");
                  await Promise.all([refreshWebhook(), reload()]);
                }}
                className="ml-auto text-muted-foreground hover:text-down"
              >
                Remove
              </button>
            </>
          )}
        </div>
        {hookNote && <p className="mt-3 text-xs text-muted-foreground">{hookNote}</p>}
          </TabsContent>
          <TabsContent value="email" className="pt-3">
            <p className="text-sm leading-6 text-muted-foreground">No connection needed. Enable Email in New alert to receive notifications at your sign-in email, or use a different address for the alert you are creating.</p>
            <label className="mt-4 block text-sm">Email address (optional)
              <input type="email" value={emailTo} onChange={e => setEmailTo(e.target.value)} placeholder="Blank = your sign-in email" className="mt-1 h-11 w-full rounded-[10px] border border-border bg-background px-3.5 text-base text-foreground" />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">This applies to the new alert and its test notification, not alerts you have already saved. Use Send test notification in New alert to check your selected delivery channels.</p>
          </TabsContent>
        </Tabs>
      </section>

      <section aria-labelledby="your-alerts-heading" className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 id="your-alerts-heading">
          <button type="button" aria-expanded={alertsExpanded} aria-controls="your-alerts-list" onClick={() => setAlertsExpanded(!alertsExpanded)} className="flex w-full items-center justify-between gap-3 text-left font-semibold">
            <span>Your alerts <span className="ml-2 text-sm font-normal text-muted-foreground">{alerts.length}</span></span>
            <ChevronDown aria-hidden="true" className={`size-5 shrink-0 ${alertsExpanded ? "rotate-180" : ""}`} />
          </button>
        </h2>
        {!alertsExpanded && alerts.length > 1 && <p className="mt-2 text-xs text-muted-foreground">Latest alert shown · expand to see all {alerts.length}.</p>}
        <div id="your-alerts-list">
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No alerts yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(alertsExpanded ? alerts : alerts.slice(0, 1)).map((a) => (
              <li
                key={a.id}
                data-testid={`alert-${a.id}`}
                className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm"
              >
                <span className="min-w-0 break-words">
                  {a.kind === "trending_runner" ? <>
                    <strong className="text-primary">Trending runner</strong> · holding{" "}
                    <strong className="text-primary">${(a.runner_current_symbol ?? a.symbol_b).toUpperCase()}</strong> —{" "}
                    {alertLabel(a.kind, a.config).replace(/^Trending runner ·\s*/, "")}
                  </> : <>
                    <strong className="text-primary">${a.symbol_a.toUpperCase()}</strong> vs{" "}
                    <strong className="text-primary">${a.symbol_b.toUpperCase()}</strong> —{" "}
                    {alertLabel(a.kind, a.config)}
                  </>} ·{" "}
                  {TF_WORDS[a.timeframe] ?? a.timeframe}
                  <span className="ml-2 text-muted-foreground">
                    {[a.notify_email && (a.notify_email_address ?? "email"), a.notify_telegram && "telegram", a.notify_webhook && "webhook"]
                      .filter(Boolean)
                      .join(" + ")}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {a.kind === "trending_runner" && `Tracked holding: $${(a.runner_current_symbol ?? a.symbol_b).toUpperCase()} · `}
                    {a.kind === "trending_runner"
                      ? a.last_state === "rotation_pending" ? "Rotation sent — waiting for the agent to confirm" : "Holding — watching for a qualifying runner"
                      : a.last_state === null
                      ? "Waiting for the first check"
                      : a.last_state === "flat"
                        ? "Waiting for a signal"
                        : a.last_state === "stopped"
                          ? "Trailing stop hit — waiting for the signal to reset"
                        : `In signal (${a.last_state})`}
                    {a.last_fired_at ? ` · last message ${when(a.last_fired_at)}` : ""}
                  </span>
                </span>
                <button
                  onClick={async () => {
                    await deleteAlert({ data: { id: a.id } });
                    await reload();
                  }}
                  className="shrink-0 text-muted-foreground hover:text-down"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        </div>
      </section>

      <section aria-labelledby="recent-notifications-heading" className="mt-8 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 id="recent-notifications-heading">
          <button type="button" aria-expanded={notificationsExpanded} aria-controls="recent-notifications-list" onClick={() => setNotificationsExpanded(!notificationsExpanded)} className="flex w-full items-center justify-between gap-3 text-left font-semibold">
            <span>Recent notifications <span className="ml-2 text-sm font-normal text-muted-foreground">{deliveries.length}</span></span>
            <ChevronDown aria-hidden="true" className={`size-5 shrink-0 ${notificationsExpanded ? "rotate-180" : ""}`} />
          </button>
        </h2>
        {!notificationsExpanded && deliveries.length > 1 && <p className="mt-2 text-xs text-muted-foreground">Latest notification shown · expand to see all {deliveries.length} recent attempts.</p>}
        <div id="recent-notifications-list">
        {deliveries.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing sent yet. Use “Send test notification” to check email, Telegram and your webhook work.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(notificationsExpanded ? deliveries : deliveries.slice(0, 1)).map((d) => (
              <li
                key={d.id}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className={d.ok ? "text-up" : "text-down"}>{d.ok ? "Sent" : "Failed"}</span>
                  <span className="text-muted-foreground">· {d.channel}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {when(d.created_at)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-muted-foreground">{d.message}</p>
                {!d.ok && d.detail && <p className="mt-1 text-xs text-down">{d.detail}</p>}
              </li>
            ))}
          </ul>
        )}
        </div>
      </section>
    </main>
  );
}
