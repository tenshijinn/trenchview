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
import { SIGNAL_KEYS, SIGNAL_RULES } from "@/lib/backtest";
import { alertLabel, MAX_ALERT_SIGNALS, SIGNAL_LABELS } from "@/lib/alert-signal";
import { STOP_HELP, type StopAtr } from "@/lib/stop-levels";
import { StopLevelSwitch } from "@/components/StopLevelSwitch";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_authenticated/alerts")({
  staticData: { sitemap: false },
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

  const tgDeepLink = tg?.bot ? `https://t.me/${tg.bot}?start=${tg.code}` : null;

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <Link to="/app" className="text-sm text-muted-foreground hover:text-foreground">
        ← Back to charts
      </Link>
      <h1 className="mt-5 text-3xl font-bold">Signal alerts</h1>
      <p className="mt-1 text-muted-foreground">
        We check your pairs every few minutes and message you when a signal fires.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        Last check {when(runStatus?.at ?? null)}
        {runStatus?.at ? ` · ${runStatus.checked} alert${runStatus.checked === 1 ? "" : "s"} looked at` : ""}
      </p>

      <section className="mt-8 rounded-2xl border-2 border-border bg-card p-5">
        <h2 className="text-base font-semibold">New alert</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {kind !== "trending_runner" && <label className="text-sm">
            Token A
            <select
              value={tokenA}
              onChange={(e) => setTokenA(e.target.value)}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            >
              {tokens.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.symbol.toUpperCase()}
                </option>
              ))}
            </select>
          </label>}
          <label className="text-sm">
            {kind === "trending_runner" ? "Starting holding" : "Token B"}
            <select
              value={tokenB}
              onChange={(e) => setTokenB(e.target.value)}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            >
              {tokens.filter(t => kind !== "trending_runner" || (!t.id.startsWith("hl:") && !t.id.startsWith("lp:"))).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.symbol.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Alert type
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            >
              {KINDS.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Timeframe
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value)}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            >
              {TIMEFRAMES.map((t) => (
                <option key={t.k} value={t.k}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {kind === "ratio_move" && (
            <label className="text-sm">
              Move of at least (%)
              <input
                type="number"
                min={1}
                value={pct}
                onChange={(e) => setPct(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
              />
            </label>
          )}
        </div>

        {kind === "trending_runner" && <p className="mt-4 text-sm text-muted-foreground">Rotate from your current holding into the next leading runner only when it is rising against your holding and all selected indicators agree. Stops and indicator exits look for a replacement runner, never automatically USDC. If none qualifies, keep the current holding. Hermes must confirm each completed swap before another rotation.</p>}
        {kind !== "ratio_move" && (
          <div className="mt-4 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span>Indicators</span>
              <span className="text-xs text-muted-foreground">
                {signals.length} / {MAX_ALERT_SIGNALS} selected
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Indicators">
              {SIGNAL_KEYS.map((k) => {
                const on = signals.includes(k);
                const full = !on && signals.length >= MAX_ALERT_SIGNALS;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    disabled={full}
                    title={SIGNAL_RULES[k]}
                    onClick={() =>
                      setSignals((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]))
                    }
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
          {byEmail && (
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              placeholder="Email address (blank = your sign-in email)"
              className="w-64 rounded-lg border-2 border-border bg-panel px-3 py-2"
            />
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={byTelegram}
              onChange={(e) => setByTelegram(e.target.checked)}
            />
            Telegram
          </label>
          <label className={`flex items-center gap-2 ${hook ? "" : "text-muted-foreground"}`}>
            <input
              type="checkbox"
              checked={byWebhook}
              disabled={!hook}
              onChange={(e) => setByWebhook(e.target.checked)}
            />
            Webhook{hook ? "" : " (add an address below)"}
          </label>
          <button
            onClick={() => void runTest()}
            disabled={testing}
            className="rounded-xl border-2 border-border px-3 py-2 font-medium disabled:opacity-60"
          >
            {testing ? "Sending…" : "Send test notification"}
          </button>
          <button
            onClick={() => void submit()}
            disabled={saving}
            className="ml-auto rounded-xl border-2 border-primary bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving ? "Saving…" : "Create alert"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-down">{error}</p>}
        {testNote && <p className="mt-3 text-xs text-muted-foreground">{testNote}</p>}
      </section>

      <section className="mt-8 rounded-2xl border-2 border-border bg-card p-5">
        <h2 className="text-base font-semibold">Telegram</h2>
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
      </section>

      <section className="mt-8 rounded-2xl border-2 border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-base font-semibold">Webhook</h2>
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
      </section>

      <section className="mt-8">
        <h2 className="text-base font-semibold">Your alerts</h2>
        {alerts.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No alerts yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {alerts.map((a) => (
              <li
                key={a.id}
                data-testid={`alert-${a.id}`}
                className="flex items-center justify-between rounded-xl border-2 border-border bg-card px-4 py-3 text-sm"
              >
                <span>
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
                  className="text-muted-foreground hover:text-down"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-base font-semibold">Recent notifications</h2>
        {deliveries.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing sent yet. Use “Send test notification” to check email, Telegram and your webhook work.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {deliveries.map((d) => (
              <li
                key={d.id}
                className="rounded-xl border-2 border-border bg-card px-4 py-3 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className={d.ok ? "text-up" : "text-down"}>{d.ok ? "Sent" : "Failed"}</span>
                  <span className="text-muted-foreground">· {d.channel}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {when(d.created_at)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{d.message}</p>
                {!d.ok && d.detail && <p className="mt-1 text-xs text-down">{d.detail}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
