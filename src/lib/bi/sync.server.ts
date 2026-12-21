// Writes the business reports to Notion. Safe to run at any time and as often as needed:
// every row has a stable key, unchanged rows are skipped, and a run that stops early is
// continued by the next one.
import { OWNER_EMAILS } from "@/lib/auth.server";
import { DEFAULT_REFERRAL_CODES } from "@/utils/payments.functions";
import { NotionError, notion } from "./notion.server";
import { addDays, buildRows, type Row, type Snapshot, type StripeFacts, type Value } from "./rows";
import { DATABASES, DAY_RELATION, PARENT_ICON, PARENT_TITLE, type DbKey, type DbSpec } from "./schema";
import { stripeFacts } from "./stripe.server";

type DbState = { database_id: string; data_source_id: string; schema: string };
type State = { parent_page_id?: string; databases: Partial<Record<DbKey, DbState>> };
type Known = { page_id: string; hash: string };
type Task = { spec: DbSpec; row: Row; properties: Record<string, unknown>; hash: string; existing: Known | undefined };

const HISTORY_DAYS = 100;
/** Days this recent are recalculated on every run; older rows are written once and then left as recorded. */
const LIVE_DAYS = 2;

const plain = (content: string) => [{ type: "text", text: { content: content.slice(0, 1900) } }];

async function sha(value: unknown): Promise<string> {
  const { createHash } = await import("node:crypto");
  return createHash("sha1").update(JSON.stringify(value)).digest("hex");
}

function schemaProperties(spec: DbSpec, dailySource: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of spec.columns) {
    if (col.type === "title") out[col.name] = { title: {} };
    else if (col.type === "number") out[col.name] = { number: { format: "number" } };
    else if (col.type === "percent") out[col.name] = { number: { format: "percent" } };
    else if (col.type === "dollar") out[col.name] = { number: { format: "dollar" } };
    else if (col.type === "text") out[col.name] = { rich_text: {} };
    else if (col.type === "date") out[col.name] = { date: {} };
    else if (col.type === "select") out[col.name] = { select: {} };
    else if (col.type === "formula") out[col.name] = { formula: { expression: col.expression ?? "" } };
    else if (col.type === "relation" && dailySource) out[col.name] = { relation: { data_source_id: dailySource, type: "single_property", single_property: {} } };
  }
  return out;
}

function rowProperties(spec: DbSpec, values: Record<string, Value>, dayPage: string | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const col of spec.columns) {
    if (col.type === "relation") { if (dayPage) out[col.name] = { relation: [{ id: dayPage }] }; continue; }
    if (col.type === "formula" || !(col.name in values)) continue;
    const value = values[col.name] ?? null;
    if (col.type === "title") out[col.name] = { title: plain(String(value ?? "")) };
    else if (col.type === "text") out[col.name] = { rich_text: value === null || value === "" ? [] : plain(String(value)) };
    else if (col.type === "date") out[col.name] = { date: value === null ? null : { start: String(value) } };
    else if (col.type === "select") out[col.name] = { select: value === null || value === "" ? null : { name: String(value).replace(/,/g, " ").slice(0, 100) } };
    else out[col.name] = { number: typeof value === "number" && Number.isFinite(value) ? value : null };
  }
  return out;
}

export async function runBiSync(options: { maxWrites: number; budgetMs: number }): Promise<{ ok: boolean; written: number; pending: number; notes: string[] }> {
  const started = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const notes: string[] = [];
  const { data: run } = await db.from("bi_sync_runs").insert({}).select("id").single();
  let written = 0, pending = 0;
  const finish = async (ok: boolean) => {
    if (run?.id) await db.from("bi_sync_runs").update({ finished_at: new Date().toISOString(), ok, written, pending, detail: notes.join(" | ").slice(0, 1500) || null }).eq("id", run.id);
    if (ok) await db.from("bi_sync_state").upsert({ key: "last_success", value: { at: new Date().toISOString(), written, pending }, updated_at: new Date().toISOString() });
    return { ok, written, pending, notes };
  };

  try {
    const syncedAt = new Date().toISOString();
    const today = syncedAt.slice(0, 10);
    const { data: snapshot, error } = await db.rpc("bi_snapshot", { _from: addDays(today, -HISTORY_DAYS), _to: today, _internal_emails: OWNER_EMAILS });
    if (error || !snapshot) throw new Error("The figures could not be calculated.");

    let stripe: StripeFacts | null = null;
    try {
      stripe = await stripeFacts(DEFAULT_REFERRAL_CODES);
    } catch (reason) {
      // Revenue cells stay blank (unavailable) rather than showing a false zero.
      console.error("Stripe figures unavailable", reason);
      notes.push("Payment figures were unavailable this run; revenue cells were left as they were.");
    }

    /* ---- Notion structure: created once, extended when the layout gains a column ---- */
    const { data: saved } = await db.from("bi_sync_state").select("value").eq("key", "notion").maybeSingle();
    const state: State = { databases: {}, ...((saved?.value as State | undefined) ?? {}) };
    const saveState = () => db.from("bi_sync_state").upsert({ key: "notion", value: state, updated_at: new Date().toISOString() });
    if (!state.parent_page_id) {
      const found = await notion("POST", "/search", { filter: { property: "object", value: "page" }, page_size: 50 });
      const pages = ((found.results ?? []) as any[]).filter((p) => !p.in_trash);
      const titleOf = (p: any) => ((p.properties?.title?.title ?? []) as any[]).map((t) => t.plain_text ?? "").join("");
      const existing = pages.find((p) => titleOf(p).includes(PARENT_TITLE));
      const host = pages.find((p) => p.parent?.type === "workspace") ?? pages[0];
      if (!existing && !host) throw new Error("No Notion page has been shared with TrenchView yet.");
      state.parent_page_id = existing?.id ?? (await notion("POST", "/pages", {
        parent: { type: "page_id", page_id: host.id },
        icon: { type: "emoji", emoji: PARENT_ICON },
        properties: { title: { title: plain(PARENT_TITLE) } },
        children: [{ object: "block", type: "paragraph", paragraph: { rich_text: plain("Updated automatically by TrenchView at 00:00, 06:00, 12:00 and 18:00 UTC. Days are UTC. A blank cell means the figure was not available; 0 means it was measured and nothing happened. The owner account, previews and known bots are left out. No emails or other personal details are written here.") } }],
      })).id;
      await saveState();
    }
    for (const spec of DATABASES) {
      const properties = schemaProperties(spec, state.databases.daily?.data_source_id);
      const schema = await sha(properties);
      const current = state.databases[spec.key];
      if (!current) {
        const created = await notion("POST", "/databases", {
          parent: { type: "page_id", page_id: state.parent_page_id },
          title: plain(spec.title), description: plain(spec.description), icon: { type: "emoji", emoji: spec.icon }, is_inline: true,
          initial_data_source: { properties },
        });
        const source = created.data_sources?.[0]?.id;
        if (!source) throw new Error(`Notion did not return a table for ${spec.title}.`);
        state.databases[spec.key] = { database_id: created.id, data_source_id: source, schema };
        await saveState();
      } else if (current.schema !== schema) {
        await notion("PATCH", `/data_sources/${current.data_source_id}`, { properties });
        current.schema = schema;
        await saveState();
      }
    }

    /* ---- Rows ---- */
    const built = buildRows({ snapshot: snapshot as Snapshot, stripe, today, syncedAt });
    const known = new Map<string, Known>();
    for (let from = 0; ; from += 1000) {
      const { data: page, error: readError } = await db.from("bi_notion_rows").select("db,row_key,page_id,hash").order("db").order("row_key").range(from, from + 999);
      if (readError) throw new Error("The sync record could not be read.");
      for (const item of (page ?? []) as { db: string; row_key: string; page_id: string; hash: string }[]) known.set(`${item.db}|${item.row_key}`, { page_id: item.page_id, hash: item.hash });
      if (!page || page.length < 1000) break;
    }
    const liveFrom = addDays(today, -LIVE_DAYS);
    const isLive = (row: Row) => !row.day || row.day >= liveFrom;

    const plan = async (spec: DbSpec, live: boolean): Promise<Task[]> => {
      const tasks: Task[] = [];
      const rows = built[spec.key].filter((row) => isLive(row) === live).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
      for (const row of rows) {
        // Without payment figures, revenue rows and discount codes keep what was last recorded.
        if (!stripe && (spec.key === "revenue" || spec.key === "discounts")) continue;
        const existing = known.get(`${spec.key}|${row.key}`);
        if (existing && !live) continue;
        const values: Record<string, Value> = { ...row.values, ...(!row.day || row.day === today ? row.today : {}) };
        if (!stripe) {
          // Money figures depend on the payment provider: leave them untouched instead of blanking them.
          if (spec.key === "executive" && values["Unit"] === "USD") continue;
          for (const col of spec.columns) if (col.type === "dollar") delete values[col.name];
          delete values["Revenue vs previous day"];
        }
        const dayPage = row.day && spec.key !== "daily" ? known.get(`daily|${row.day}`)?.page_id : undefined;
        const properties = rowProperties(spec, values, dayPage);
        const hash = await sha(properties);
        if (existing?.hash === hash) continue;
        tasks.push({ spec, row, properties, hash, existing });
      }
      return tasks;
    };

    const write = async (task: Task) => {
      const source = state.databases[task.spec.key]!.data_source_id;
      const create = () => notion("POST", "/pages", { parent: { type: "data_source_id", data_source_id: source }, properties: task.properties });
      let pageId: string;
      if (task.existing) {
        try {
          pageId = (await notion("PATCH", `/pages/${task.existing.page_id}`, { properties: task.properties })).id;
        } catch (reason) {
          // A row deleted by hand in Notion is written again rather than failing every run.
          if (!(reason instanceof NotionError) || (reason.status !== 404 && !/archived|trash/i.test(reason.message))) throw reason;
          pageId = (await create()).id;
        }
      } else pageId = (await create()).id;
      const entry = { page_id: pageId, hash: task.hash };
      known.set(`${task.spec.key}|${task.row.key}`, entry);
      await db.from("bi_notion_rows").upsert({ db: task.spec.key, row_key: task.row.key, ...entry, updated_at: new Date().toISOString() });
      written += 1;
    };

    const outOfBudget = () => written >= options.maxWrites || Date.now() - started > options.budgetMs;
    let failures = 0;
    for (const live of [true, false]) {
      for (const spec of DATABASES) {
        const tasks = await plan(spec, live);
        let next = 0;
        // Two writers at a time keeps well inside Notion's request limit.
        await Promise.all([0, 1].map(async () => {
          while (next < tasks.length && !outOfBudget() && failures < 5) {
            const task = tasks[next++]!;
            try { await write(task); } catch (reason) {
              failures += 1;
              pending += 1;
              console.error("Notion row failed", task.spec.key, reason);
              if (failures === 1) notes.push(`A row in ${task.spec.title} could not be written: ${reason instanceof Error ? reason.message.slice(0, 300) : "unknown error"}`);
            }
          }
        }));
        pending += tasks.length - next;
      }
    }
    if (pending) notes.push(`${pending} rows are waiting for the next run.`);
    return await finish(failures === 0);
  } catch (reason) {
    console.error("Business report sync failed", reason);
    notes.push(reason instanceof Error ? reason.message.slice(0, 400) : "Sync failed.");
    return await finish(false);
  }
}
