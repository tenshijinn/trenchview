// Turns the raw figures into the rows written to Notion. Pure, so the arithmetic is tested.
// A value of null means "not available" and is written as a blank cell; 0 is a real zero.
import { featureInfo } from "../analytics-events";
import type { DbKey } from "./schema";

export type Value = string | number | null;
/** `day` marks a dated row; `today` values are only sent for the current day (point-in-time figures). */
export type Row = { key: string; day?: string; values: Record<string, Value>; today?: Record<string, Value> };

export type DayCore = {
  day: string;
  new_registrations: number; total_members: number; paid_members: number; comp_members: number;
  new_subscriptions: number; wallet_passes: number; cancelled_subscriptions: number; expired_subscriptions: number;
  visits: number | null; page_views: number | null; active_users: number | null; weekly_active_users: number | null;
  monthly_active_users: number | null; returning_users: number | null; charts_opened: number | null; backtests: number | null;
  swaps_started: number | null; alerts_created: number; alerts_triggered: number;
  mcp_requests: number | null; api_requests: number | null; api_errors: number | null; rate_limit_incidents: number | null;
  alert_job_runs: number; notifications_sent: number; notifications_failed: number; events_recorded: number | null;
};
export type Snapshot = {
  days: DayCore[];
  acquisition: { kind: string; day: string; name: string; visits: number; page_views: number; signups: number }[];
  features: { day: string; key: string; uses: number; visits: number | null; users: number | null }[];
  pairs: { day: string; pair: string; uses: number; visits: number }[];
  api: { day: string; provider: string; item: string; requests: number; errors: number; rate_limited: number }[];
  totals: Record<string, number | string | null>;
};
export type StripeDay = { payments: number; failed: number; gross: number; refunds: number; fees: number; net: number; discounts: number; new_subscriptions: number; cancelled_subscriptions: number };
export type CodeFact = { code: string; status: string; percent_off: number | null; created: string | null; expires: string | null; redemptions: number; active_subscriptions: number; revenue: number; discounts: number };
export type StripeFacts = {
  days: Record<string, StripeDay>;
  mrr: number; active: number; trialing: number; paying: number;
  all_time: { gross: number; net: number } | null;
  codes: CodeFact[];
};

export const WALLET_PASS_PRICE = 15;
const ALERT_RUNS_PER_DAY = 288; // the alert job runs every five minutes

/** Change from `previous` to `current` as a fraction; unknown when either side is missing or there is no base. */
export function change(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current == null || previous == null || previous === 0) return null;
  return round((current - previous) / previous, 4);
}
export function ratio(part: number | null | undefined, whole: number | null | undefined): number | null {
  if (part == null || whole == null || whole === 0) return null;
  return round(part / whole, 4);
}
const round = (v: number, digits = 2) => Number(v.toFixed(digits));
const money = (v: number | null | undefined) => (v == null ? null : round(v));

export function addDays(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);
}
export function quarterStart(day: string): string {
  const month = Number(day.slice(5, 7));
  return `${day.slice(0, 4)}-${String(Math.floor((month - 1) / 3) * 3 + 1).padStart(2, "0")}-01`;
}

/** Sum over a run of days: null when nothing in it was measured; `complete` only when every day was. */
function windowSum(values: (number | null)[]): { sum: number | null; complete: boolean } {
  const known = values.filter((v): v is number => v != null);
  return { sum: known.length ? round(known.reduce((a, b) => a + b, 0)) : null, complete: known.length === values.length && values.length > 0 };
}

type Metric = { name: string; kind: "Total over the period" | "Level"; unit: "Count" | "USD"; at: (index: number) => number | null; allTime?: number | null; note?: string };

export function buildRows(input: { snapshot: Snapshot; stripe: StripeFacts | null; today: string; syncedAt: string }): Record<DbKey, Row[]> {
  const { snapshot, stripe, today, syncedAt } = input;
  const days = snapshot.days;
  const last = days.length - 1;
  const totals = snapshot.totals;
  const num = (key: string) => (typeof totals[key] === "number" ? (totals[key] as number) : null);
  /** Activity totals only exist once counting has started; before that they are unknown, not zero. */
  const counted = (key: string) => (totals["tracking_since"] ? num(key) : null);
  const pay = (day: string): StripeDay | null => (stripe ? stripe.days[day] ?? { payments: 0, failed: 0, gross: 0, refunds: 0, fees: 0, net: 0, discounts: 0, new_subscriptions: 0, cancelled_subscriptions: 0 } : null);
  const walletRevenue = (d: DayCore) => d.wallet_passes * WALLET_PASS_PRICE;
  const gross = (d: DayCore) => { const p = pay(d.day); return p ? round(p.gross + walletRevenue(d)) : null; };
  const net = (d: DayCore) => { const p = pay(d.day); return p ? round(p.net + walletRevenue(d)) : null; };
  const arppu = (() => {
    if (!stripe) return null;
    const recent = days.slice(-30).reduce((sum, d) => sum + (gross(d) ?? 0), 0);
    return stripe.paying > 0 ? round(recent / stripe.paying) : null;
  })();

  const daily: Row[] = [], membership: Row[] = [], revenue: Row[] = [], infra: Row[] = [];
  days.forEach((d, i) => {
    const prev = i > 0 ? days[i - 1] : undefined;
    const p = pay(d.day);
    daily.push({
      key: d.day, day: d.day,
      values: {
        Day: d.day, Date: d.day, Visits: d.visits, "Page views": d.page_views, "New registrations": d.new_registrations, "Total members": d.total_members,
        "Paid members": d.paid_members, "Active signed-in users": d.active_users, "Charts opened": d.charts_opened, Backtests: d.backtests,
        "Alerts triggered": d.alerts_triggered, "Gross revenue": gross(d), "Net revenue": net(d), "API requests": d.api_requests, "MCP requests": d.mcp_requests,
        "Visits vs previous day": change(d.visits, prev?.visits), "Registrations vs previous day": change(d.new_registrations, prev?.new_registrations),
        "Revenue vs previous day": prev ? change(gross(d), gross(prev)) : null,
      },
      today: { MRR: money(stripe?.mrr) },
    });
    const monthAgo = i >= 30 ? days[i - 30] : undefined;
    const lost = days.slice(Math.max(0, i - 29), i + 1).reduce((sum, x) => sum + x.cancelled_subscriptions + x.expired_subscriptions, 0);
    membership.push({
      key: d.day, day: d.day,
      values: {
        Day: d.day, Date: d.day, "New registrations": d.new_registrations, "Total members": d.total_members, "Paid members": d.paid_members,
        "Complimentary members": d.comp_members, "Free members": Math.max(0, d.total_members - d.paid_members - d.comp_members),
        "Daily active users": d.active_users, "Weekly active users": d.weekly_active_users, "Monthly active users": d.monthly_active_users,
        "Returning users": d.returning_users, "Visitor to registration rate": ratio(d.new_registrations, d.visits),
        "Free to paid rate": ratio(d.paid_members, d.total_members), "Membership growth": change(d.total_members, prev?.total_members),
        "Cancelled subscriptions": d.cancelled_subscriptions, "Expired subscriptions": d.expired_subscriptions,
        "Churn rate (30 days)": monthAgo ? ratio(lost, monthAgo.paid_members) : null,
      },
    });
    revenue.push({
      key: d.day, day: d.day,
      values: {
        Day: d.day, Date: d.day, "Successful payments": p ? p.payments : null, "Failed payments": p ? p.failed : null, "Gross revenue": gross(d),
        Refunds: money(p?.refunds), Fees: money(p?.fees), "Net revenue": net(d), "Discounts given": money(p?.discounts),
        "New subscriptions": p ? p.new_subscriptions + d.wallet_passes : d.new_subscriptions, "Cancelled subscriptions": p ? p.cancelled_subscriptions : d.cancelled_subscriptions,
        "Expired subscriptions": d.expired_subscriptions, "Wallet passes sold": d.wallet_passes, "Wallet pass revenue": walletRevenue(d),
      },
      today: {
        MRR: money(stripe?.mrr), ARR: stripe ? round(stripe.mrr * 12) : null, "Active subscriptions": stripe?.active ?? null,
        "Trialing subscriptions": stripe?.trialing ?? null, "Average revenue per paying user (30 days)": arppu,
      },
    });
    const coingecko = snapshot.api.filter((a) => a.day === d.day && a.provider.startsWith("coingecko")).reduce((sum, a) => sum + a.requests, 0);
    // Today is still in progress, so compare against the runs expected so far.
    const expected = d.day === today ? Math.max(1, Math.floor(((Date.parse(syncedAt) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) * ALERT_RUNS_PER_DAY)) : ALERT_RUNS_PER_DAY;
    infra.push({
      key: d.day, day: d.day,
      values: {
        Day: d.day, Date: d.day, "API requests": d.api_requests, "API errors": d.api_errors, "Rate-limit incidents": d.rate_limit_incidents,
        "CoinGecko requests": d.api_requests == null ? null : coingecko, "MCP requests": d.mcp_requests, "Alert job runs": d.alert_job_runs,
        "Alert job uptime": Math.min(1, round(d.alert_job_runs / expected, 4)), "Notifications sent": d.notifications_sent,
        "Notifications failed": d.notifications_failed, "Activity events recorded": d.events_recorded,
      },
      today: { "Database size (MB)": num("database_bytes") == null ? null : round((num("database_bytes") as number) / 1_048_576, 1) },
    });
  });

  const marketing: Row[] = snapshot.acquisition.map((a) => {
    const name = (a.name || "(none)").slice(0, 100);
    const title = `${a.day} · ${a.kind} · ${name}`;
    return { key: title, day: a.day, values: { Entry: title, Date: a.day, Type: a.kind, Value: name, Visits: a.visits, "Page views": a.page_views, Registrations: a.signups, "Visit to registration rate": ratio(a.signups, a.visits) } };
  });

  const features: Row[] = [
    ...snapshot.features.map((f) => {
      const info = featureInfo(f.key);
      return { key: `${f.day} · ${f.key}`, day: f.day, values: { Entry: `${f.day} · ${info.label}`, Date: f.day, Type: "Feature", Feature: info.label, Group: info.group, Uses: f.uses, "Visits using it": f.visits, "Signed-in users": f.users } };
    }),
    ...snapshot.pairs.map((p) => ({ key: `${p.day} · pair · ${p.pair}`, day: p.day, values: { Entry: `${p.day} · ${p.pair}`, Date: p.day, Type: "Popular pair", Feature: p.pair.slice(0, 100), Group: "Charts", Uses: p.uses, "Visits using it": p.visits, "Signed-in users": null } })),
  ];

  const api: Row[] = snapshot.api.map((a) => ({
    key: `${a.day} · ${a.provider} · ${a.item}`, day: a.day,
    values: { Entry: `${a.day} · ${a.provider} · ${a.item}`, Date: a.day, Provider: a.provider, "Endpoint or tool": a.item, Requests: a.requests, Errors: a.errors, "Rate-limit hits": a.rate_limited, "Error rate": ratio(a.errors, a.requests) },
  }));

  const discounts: Row[] = (stripe?.codes ?? []).map((c) => ({
    key: c.code,
    values: { Code: c.code, Status: c.status, "Percent off": c.percent_off, Created: c.created, Expires: c.expires, Redemptions: c.redemptions, "Active subscriptions": c.active_subscriptions, "Revenue attributed": money(c.revenue), "Discounts given": money(c.discounts), "Last synced": syncedAt },
  }));

  const field = (pick: (d: DayCore) => number | null) => (index: number) => { const d = days[index]; return d ? pick(d) : null; };
  const untracked = "Counted from the day activity counting was switched on.";
  const metrics: Metric[] = [
    { name: "Visits", kind: "Total over the period", unit: "Count", at: field((d) => d.visits), allTime: counted("visits"), note: untracked },
    { name: "Page views", kind: "Total over the period", unit: "Count", at: field((d) => d.page_views), allTime: counted("page_views"), note: untracked },
    { name: "New registrations", kind: "Total over the period", unit: "Count", at: field((d) => d.new_registrations), allTime: num("members") },
    { name: "Total members", kind: "Level", unit: "Count", at: field((d) => d.total_members) },
    { name: "Paid members", kind: "Level", unit: "Count", at: field((d) => d.paid_members) },
    { name: "Complimentary members", kind: "Level", unit: "Count", at: field((d) => d.comp_members) },
    { name: "Weekly active users", kind: "Level", unit: "Count", at: field((d) => d.weekly_active_users), note: "Signed-in members active in the 7 days up to that day." },
    { name: "Monthly active users", kind: "Level", unit: "Count", at: field((d) => d.monthly_active_users), note: "Signed-in members active in the 30 days up to that day." },
    { name: "Gross revenue", kind: "Total over the period", unit: "USD", at: field(gross), allTime: stripe?.all_time ? round(stripe.all_time.gross + days.reduce((s, d) => s + walletRevenue(d), 0)) : null },
    { name: "Net revenue", kind: "Total over the period", unit: "USD", at: field(net), allTime: stripe?.all_time ? round(stripe.all_time.net + days.reduce((s, d) => s + walletRevenue(d), 0)) : null },
    { name: "New subscriptions", kind: "Total over the period", unit: "Count", at: field((d) => { const p = pay(d.day); return p ? p.new_subscriptions + d.wallet_passes : d.new_subscriptions; }) },
    { name: "Cancelled subscriptions", kind: "Total over the period", unit: "Count", at: field((d) => pay(d.day)?.cancelled_subscriptions ?? d.cancelled_subscriptions) },
    { name: "Charts opened", kind: "Total over the period", unit: "Count", at: field((d) => d.charts_opened), allTime: counted("charts_opened"), note: untracked },
    { name: "Backtests", kind: "Total over the period", unit: "Count", at: field((d) => d.backtests), allTime: counted("backtests"), note: untracked },
    { name: "Alerts triggered", kind: "Total over the period", unit: "Count", at: field((d) => d.alerts_triggered), allTime: num("alerts_triggered") },
    { name: "MCP requests", kind: "Total over the period", unit: "Count", at: field((d) => d.mcp_requests), allTime: num("mcp_requests"), note: "Counted from the day request counting was switched on." },
    { name: "API requests", kind: "Total over the period", unit: "Count", at: field((d) => d.api_requests), allTime: num("api_requests"), note: "Counted from the day request counting was switched on." },
    { name: "API errors", kind: "Total over the period", unit: "Count", at: field((d) => d.api_errors), allTime: num("api_errors") },
  ];
  if (stripe) {
    // Recurring revenue is only known as of now, so earlier columns stay blank until history builds up in the daily tables.
    metrics.push({ name: "MRR", kind: "Level", unit: "USD", at: (i) => (i === last ? round(stripe.mrr) : null), note: "Monthly recurring revenue from active card subscriptions, after discounts. Trials are not counted until they pay." });
    metrics.push({ name: "ARR", kind: "Level", unit: "USD", at: (i) => (i === last ? round(stripe.mrr * 12) : null), note: "MRR × 12." });
  }
  const quarter = quarterStart(today);
  const executive: Row[] = metrics.map((m) => {
    const range = (from: number, to: number) => windowSum(Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => (from + k >= 0 ? m.at(from + k) : null)));
    const level = m.kind === "Level";
    const now7 = level ? { sum: m.at(last), complete: m.at(last) != null } : range(last - 6, last);
    const before7 = level ? { sum: m.at(last - 7), complete: m.at(last - 7) != null } : range(last - 13, last - 7);
    const now30 = level ? { sum: m.at(last), complete: m.at(last) != null } : range(last - 29, last);
    const before30 = level ? { sum: m.at(last - 30), complete: m.at(last - 30) != null } : range(last - 59, last - 30);
    const quarterIndex = days.findIndex((d) => d.day >= quarter);
    return {
      key: m.name,
      values: {
        Metric: m.name, Kind: m.kind, Unit: m.unit, Today: m.at(last), Yesterday: m.at(last - 1), "Day change": change(m.at(last), m.at(last - 1)),
        "Last 7 days": now7.sum, "Previous 7 days": before7.sum, "7-day change": now7.complete && before7.complete ? change(now7.sum, before7.sum) : null,
        "Last 30 days": now30.sum, "Previous 30 days": before30.sum, "30-day change": now30.complete && before30.complete ? change(now30.sum, before30.sum) : null,
        "This quarter": level ? m.at(last) : quarterIndex < 0 ? null : range(quarterIndex, last).sum,
        "All time": level ? m.at(last) : m.allTime ?? null, "Last synced": syncedAt, Note: m.note ?? "",
      },
    };
  });

  return { daily, executive, membership, revenue, discounts, marketing, features, api, infra };
}
