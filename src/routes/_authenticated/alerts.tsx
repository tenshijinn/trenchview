import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  createAlert,
  deleteAlert,
  getTelegramLink,
  listAlerts,
  type AlertRow,
} from "@/lib/alerts.functions";
import { getEntitlement } from "@/lib/account.functions";
import { getMarketTokens } from "@/lib/market.functions";
import type { Token } from "@/lib/market";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({
    meta: [
      { title: "Signal alerts — TrenchingView" },
      {
        name: "description",
        content:
          "Get an email or Telegram message when a TrenchingView indicator signal fires on your token pairing.",
      },
      { property: "og:title", content: "Signal alerts — TrenchingView" },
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
  ["ema_cross", "EMA 21 / 55 cross"],
  ["sma200", "Price crosses SMA 200"],
  ["supertrend", "Supertrend flips"],
  ["rsi", "RSI 14 crosses 30 / 70"],
  ["macd", "MACD crosses its signal"],
  ["bollinger", "Price exits Bollinger bands"],
  ["ratio_move", "Ratio moves by a set %"],
];

const TFS = ["1", "7", "30", "90", "365"];
const TF_WORDS: Record<string, string> = {
  "1": "1 day",
  "7": "1 week",
  "30": "1 month",
  "90": "3 months",
  "365": "1 year",
};

function AlertsPage() {
  const [member, setMember] = useState<boolean | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [tg, setTg] = useState<{ code: string; linked: boolean; bot: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [tokenA, setTokenA] = useState("");
  const [tokenB, setTokenB] = useState("");
  const [timeframe, setTimeframe] = useState("1");
  const [kind, setKind] = useState("ema_cross");
  const [pct, setPct] = useState(10);
  const [byEmail, setByEmail] = useState(true);
  const [byTelegram, setByTelegram] = useState(false);

  async function reload() {
    setAlerts(await listAlerts());
  }

  useEffect(() => {
    void (async () => {
      const ent = await getEntitlement().catch(() => null);
      setMember(ent?.member ?? false);
      if (!ent?.member) return;
      await reload().catch(() => undefined);
      void getTelegramLink().then(setTg).catch(() => undefined);
      const res = await getMarketTokens().catch(() => null);
      if (res) {
        const all = [...(res.gainers ?? []), ...(res.rest ?? [])].filter((t) => !t.locked);
        setTokens(all);
        setTokenA((v) => v || all[0]?.id || "");
        setTokenB((v) => v || all[1]?.id || "");
      }
    })();
  }, []);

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
    if (!a || !b || a.id === b.id) {
      setError("Pick two different tokens.");
      return;
    }
    setSaving(true);
    const res = await createAlert({
      data: {
        tokenA: a.id,
        tokenB: b.id,
        symbolA: a.symbol,
        symbolB: b.symbol,
        timeframe,
        kind,
        config: kind === "ratio_move" ? { pct } : {},
        notifyEmail: byEmail,
        notifyTelegram: byTelegram,
      },
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save that alert.");
      return;
    }
    await reload();
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      <Link to="/app" className="text-sm text-muted-foreground hover:text-foreground">
        ← Back to charts
      </Link>
      <h1 className="mt-5 text-3xl font-bold">Signal alerts</h1>
      <p className="mt-1 text-muted-foreground">
        We check your pairs every few minutes and message you when a signal fires.
      </p>

      <section className="mt-8 rounded-2xl border-2 border-border bg-card p-5">
        <h2 className="text-base font-semibold">New alert</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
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
          </label>
          <label className="text-sm">
            Token B
            <select
              value={tokenB}
              onChange={(e) => setTokenB(e.target.value)}
              className="mt-1 w-full rounded-lg border-2 border-border bg-panel px-3 py-2"
            >
              {tokens.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.symbol.toUpperCase()}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Signal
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
              {TFS.map((v) => (
                <option key={v} value={v}>
                  {TF_WORDS[v]}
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

        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={byEmail} onChange={(e) => setByEmail(e.target.checked)} />
            Email me
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={byTelegram}
              onChange={(e) => setByTelegram(e.target.checked)}
            />
            Telegram
          </label>
          <button
            onClick={() => void submit()}
            disabled={saving}
            className="ml-auto rounded-xl border-2 border-primary bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving ? "Saving…" : "Create alert"}
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-down">{error}</p>}
        {byTelegram && tg && !tg.linked && (
          <p className="mt-3 text-xs text-muted-foreground">
            To receive Telegram messages, send the code <strong>{tg.code}</strong> to{" "}
            {tg.bot ? `@${tg.bot}` : "our Telegram bot"}.
          </p>
        )}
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
                className="flex items-center justify-between rounded-xl border-2 border-border bg-card px-4 py-3 text-sm"
              >
                <span>
                  <strong className="text-primary">${a.symbol_a.toUpperCase()}</strong> vs{" "}
                  <strong className="text-primary">${a.symbol_b.toUpperCase()}</strong> —{" "}
                  {KINDS.find(([v]) => v === a.kind)?.[1] ?? a.kind} ·{" "}
                  {TF_WORDS[a.timeframe] ?? a.timeframe}
                  <span className="ml-2 text-muted-foreground">
                    {[a.notify_email && "email", a.notify_telegram && "telegram"]
                      .filter(Boolean)
                      .join(" + ")}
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
    </main>
  );
}
