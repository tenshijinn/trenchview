import { describe, expect, it } from "vitest";
import { addDays, buildRows, change, quarterStart, ratio, type DayCore, type Snapshot, type StripeFacts } from "./rows";

const day = (date: string, over: Partial<DayCore> = {}): DayCore => ({
  day: date, new_registrations: 0, total_members: 0, paid_members: 0, comp_members: 0, new_subscriptions: 0, wallet_passes: 0,
  cancelled_subscriptions: 0, expired_subscriptions: 0, visits: null, page_views: null, active_users: null, weekly_active_users: null,
  monthly_active_users: null, returning_users: null, charts_opened: null, backtests: null, swaps_started: null, alerts_created: 0,
  alerts_triggered: 0, mcp_requests: null, api_requests: null, api_errors: null, rate_limit_incidents: null, alert_job_runs: 288,
  notifications_sent: 0, notifications_failed: 0, events_recorded: null, ...over,
});
const snapshot = (days: DayCore[], totals: Snapshot["totals"] = {}): Snapshot => ({ days, acquisition: [], features: [], pairs: [], api: [], totals });
const stripe = (over: Partial<StripeFacts> = {}): StripeFacts => ({ days: {}, mrr: 0, active: 0, trialing: 0, paying: 0, all_time: { gross: 0, net: 0 }, codes: [], ...over });
const cell = (rows: { key: string; values: Record<string, unknown> }[], key: string, column: string) => rows.find((r) => r.key === key)?.values[column];

describe("report arithmetic", () => {
  it("reports change against the previous period as a fraction, and nothing when there is no base", () => {
    expect(change(150, 100)).toBe(0.5);
    expect(change(50, 100)).toBe(-0.5);
    expect(change(5, 0)).toBeNull();
    expect(change(null, 100)).toBeNull();
    expect(ratio(1, 4)).toBe(0.25);
    expect(ratio(1, 0)).toBeNull();
  });

  it("uses UTC calendar days and quarters", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(quarterStart("2026-12-21")).toBe("2026-10-01");
    expect(quarterStart("2027-02-03")).toBe("2027-01-01");
  });
});

describe("report rows", () => {
  it("keeps unavailable figures blank instead of zero", () => {
    const rows = buildRows({ snapshot: snapshot([day("2026-12-20"), day("2026-12-21")]), stripe: null, today: "2026-12-21", syncedAt: "2026-12-21T12:00:00.000Z" });
    expect(cell(rows.daily, "2026-12-21", "Visits")).toBeNull();
    expect(cell(rows.daily, "2026-12-21", "Gross revenue")).toBeNull();
    expect(cell(rows.daily, "2026-12-21", "New registrations")).toBe(0);
    expect(cell(rows.executive, "Visits", "All time")).toBeNull();
    expect(rows.executive.some((r) => r.key === "MRR")).toBe(false);
  });

  it("records a measured day with no payments as zero revenue", () => {
    const rows = buildRows({ snapshot: snapshot([day("2026-12-21")]), stripe: stripe(), today: "2026-12-21", syncedAt: "2026-12-21T12:00:00.000Z" });
    expect(cell(rows.revenue, "2026-12-21", "Gross revenue")).toBe(0);
    expect(cell(rows.revenue, "2026-12-21", "Successful payments")).toBe(0);
  });

  it("adds $15 wallet passes to card revenue and splits members into paid, complimentary and free", () => {
    const facts = stripe({ days: { "2026-12-21": { payments: 2, failed: 1, gross: 28.5, refunds: 0, fees: 1.5, net: 27, discounts: 1.5, new_subscriptions: 2, cancelled_subscriptions: 0 } }, mrr: 28.5, active: 2, paying: 2 });
    const rows = buildRows({
      snapshot: snapshot([day("2026-12-21", { wallet_passes: 1, total_members: 10, paid_members: 3, comp_members: 2, visits: 40, new_registrations: 4 })]),
      stripe: facts, today: "2026-12-21", syncedAt: "2026-12-21T12:00:00.000Z",
    });
    expect(cell(rows.revenue, "2026-12-21", "Gross revenue")).toBe(43.5);
    expect(cell(rows.revenue, "2026-12-21", "Net revenue")).toBe(42);
    expect(cell(rows.revenue, "2026-12-21", "New subscriptions")).toBe(3);
    expect(cell(rows.membership, "2026-12-21", "Free members")).toBe(5);
    expect(cell(rows.membership, "2026-12-21", "Visitor to registration rate")).toBe(0.1);
    expect(cell(rows.membership, "2026-12-21", "Free to paid rate")).toBe(0.3);
    expect(rows.revenue[0]?.today?.["ARR"]).toBe(342);
  });

  it("compares the last 7 days with the 7 days before and totals the quarter", () => {
    const days = Array.from({ length: 14 }, (_, i) => day(addDays("2026-12-08", i), { visits: i < 7 ? 10 : 15, new_registrations: 1, total_members: i + 1 }));
    const rows = buildRows({ snapshot: snapshot(days, { tracking_since: "2026-12-08", visits: 175 }), stripe: null, today: "2026-12-21", syncedAt: "2026-12-21T12:00:00.000Z" });
    expect(cell(rows.executive, "Visits", "Last 7 days")).toBe(105);
    expect(cell(rows.executive, "Visits", "Previous 7 days")).toBe(70);
    expect(cell(rows.executive, "Visits", "7-day change")).toBe(0.5);
    expect(cell(rows.executive, "Visits", "This quarter")).toBe(175);
    expect(cell(rows.executive, "Visits", "All time")).toBe(175);
    // A level figure compares today's level with the level seven days ago.
    expect(cell(rows.executive, "Total members", "Last 7 days")).toBe(14);
    expect(cell(rows.executive, "Total members", "Previous 7 days")).toBe(7);
    // A 30-day comparison needs 60 full days of figures; without them it stays blank.
    expect(cell(rows.executive, "Visits", "30-day change")).toBeNull();
  });

  it("names features from the central list and keeps unknown ones under their own name", () => {
    const base = snapshot([day("2026-12-21")]);
    base.features = [
      { day: "2026-12-21", key: "chart_opened:token_stock", uses: 3, visits: 2, users: 1 },
      { day: "2026-12-21", key: "brand_new_feature", uses: 1, visits: 1, users: 0 },
    ];
    const rows = buildRows({ snapshot: base, stripe: null, today: "2026-12-21", syncedAt: "2026-12-21T12:00:00.000Z" });
    expect(rows.features.map((r) => r.values["Feature"])).toEqual(["Token vs stock charts", "brand_new_feature"]);
  });
});
