// Shape of the Notion workspace the business reports are written to. Adding a column here
// is enough: the next sync adds it to the existing Notion database.

export type ColType = "title" | "number" | "percent" | "dollar" | "text" | "date" | "select" | "formula" | "relation";
export type Col = { name: string; type: ColType; expression?: string };
export type DbKey = "daily" | "executive" | "membership" | "revenue" | "discounts" | "marketing" | "features" | "api" | "infra";
export type DbSpec = { key: DbKey; title: string; icon: string; description: string; columns: Col[] };

export const PARENT_TITLE = "TrenchView Business Intelligence";
export const PARENT_ICON = "🟣";
export const DAY_RELATION = "Day summary";

const n = (name: string): Col => ({ name, type: "number" });
const pct = (name: string): Col => ({ name, type: "percent" });
const usd = (name: string): Col => ({ name, type: "dollar" });

/** Grouping columns so weekly, monthly and quarterly views are one "Group by" away in Notion. */
const periods: Col[] = [
  { name: "Week", type: "formula", expression: 'formatDate(prop("Date"), "YYYY-[W]WW")' },
  { name: "Month", type: "formula", expression: 'formatDate(prop("Date"), "YYYY-MM")' },
  { name: "Quarter", type: "formula", expression: 'formatDate(prop("Date"), "YYYY-[Q]Q")' },
];
const dated = (title: string): Col[] => [{ name: title, type: "title" }, { name: "Date", type: "date" }];
const linked: Col[] = [{ name: DAY_RELATION, type: "relation" }, ...periods];

// `daily` comes first: every other dated database links its rows to the day's summary row.
export const DATABASES: DbSpec[] = [
  {
    key: "daily", title: "Daily Business Metrics", icon: "📅",
    description: "One row per day (UTC) with the headline numbers. A blank cell means the figure was not available for that day; 0 means it was measured and nothing happened.",
    columns: [...dated("Day"), n("Visits"), n("Page views"), n("New registrations"), n("Total members"), n("Paid members"), n("Active signed-in users"),
      n("Charts opened"), n("Backtests"), n("Alerts triggered"), usd("Gross revenue"), usd("Net revenue"), usd("MRR"), n("API requests"), n("MCP requests"),
      pct("Visits vs previous day"), pct("Registrations vs previous day"), pct("Revenue vs previous day"), ...periods],
  },
  {
    key: "executive", title: "Executive Dashboard", icon: "🧭",
    description: "One row per key figure with today, the last 7 and 30 days, the periods before them and the change. For level figures (members, MRR) the 'previous' columns show the level 7 or 30 days ago.",
    columns: [{ name: "Metric", type: "title" }, { name: "Kind", type: "select" }, { name: "Unit", type: "select" }, n("Today"), n("Yesterday"), pct("Day change"),
      n("Last 7 days"), n("Previous 7 days"), pct("7-day change"), n("Last 30 days"), n("Previous 30 days"), pct("30-day change"), n("This quarter"), n("All time"),
      { name: "Last synced", type: "date" }, { name: "Note", type: "text" }],
  },
  {
    key: "membership", title: "Membership & Growth", icon: "👥",
    description: "Registrations, member counts, activity and churn per day. Activity figures start on the day activity counting was switched on.",
    columns: [...dated("Day"), n("New registrations"), n("Total members"), n("Paid members"), n("Complimentary members"), n("Free members"),
      n("Daily active users"), n("Weekly active users"), n("Monthly active users"), n("Returning users"), pct("Visitor to registration rate"),
      pct("Free to paid rate"), pct("Membership growth"), n("Cancelled subscriptions"), n("Expired subscriptions"), pct("Churn rate (30 days)"), ...linked],
  },
  {
    key: "revenue", title: "Revenue & Subscriptions", icon: "💵",
    description: "Card payments from Stripe (live payments only) plus wallet passes. MRR, ARR and subscription counts are recorded on the day they were measured.",
    columns: [...dated("Day"), n("Successful payments"), n("Failed payments"), usd("Gross revenue"), usd("Refunds"), usd("Fees"), usd("Net revenue"), usd("Discounts given"),
      n("New subscriptions"), n("Cancelled subscriptions"), n("Expired subscriptions"), n("Wallet passes sold"), usd("Wallet pass revenue"),
      usd("MRR"), usd("ARR"), n("Active subscriptions"), n("Trialing subscriptions"), usd("Average revenue per paying user (30 days)"), ...linked],
  },
  {
    key: "discounts", title: "Discount Code Performance", icon: "🏷️",
    description: "One row per discount code, updated in place.",
    columns: [{ name: "Code", type: "title" }, { name: "Status", type: "select" }, n("Percent off"), { name: "Created", type: "date" }, { name: "Expires", type: "date" },
      n("Redemptions"), n("Active subscriptions"), usd("Revenue attributed"), usd("Discounts given"), { name: "Last synced", type: "date" }],
  },
  {
    key: "marketing", title: "Marketing & Acquisition", icon: "📣",
    description: "Per day: the top traffic sources, campaigns (utm_campaign) and landing pages, with visits and the registrations that came from them.",
    columns: [...dated("Entry"), { name: "Type", type: "select" }, { name: "Value", type: "text" }, n("Visits"), n("Page views"), n("Registrations"), pct("Visit to registration rate"), ...linked],
  },
  {
    key: "features", title: "Feature Adoption", icon: "🧩",
    description: "Per day: how often each feature was used, plus the most opened pairs. New features appear here automatically once they are counted.",
    columns: [...dated("Entry"), { name: "Type", type: "select" }, { name: "Feature", type: "text" }, { name: "Group", type: "select" }, n("Uses"), n("Visits using it"), n("Signed-in users"), ...linked],
  },
  {
    key: "api", title: "API & MCP Analytics", icon: "🔌",
    description: "Per day: requests to each outside data provider by endpoint, and AI agent (MCP) calls by tool, with errors and rate-limit hits.",
    columns: [...dated("Entry"), { name: "Provider", type: "select" }, { name: "Endpoint or tool", type: "text" }, n("Requests"), n("Errors"), n("Rate-limit hits"), pct("Error rate"), ...linked],
  },
  {
    key: "infra", title: "Infrastructure & Operational Costs", icon: "🛠️",
    description: "Per day: provider load, reliability of the alert job and notification delivery. Cost is left blank until a measured figure exists.",
    columns: [...dated("Day"), n("API requests"), n("API errors"), n("Rate-limit incidents"), n("CoinGecko requests"), n("MCP requests"), n("Alert job runs"), pct("Alert job uptime"),
      n("Notifications sent"), n("Notifications failed"), n("Activity events recorded"), n("Database size (MB)"), usd("Estimated cost"), ...linked],
  },
];
