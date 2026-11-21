import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { removeChartCall, followCallAuthor } from "@/lib/community.functions";
import { callReturn, type ChartCall } from "@/lib/community";

export function CommunityPanel({ a, b, userId, calls, followed, showCommunity, onShowCommunity, current, loading, error, more, loadingMore, onMore, onRefresh, onFocus }: {
  a: string; b: string; userId: string | undefined;
  calls: ChartCall[]; followed: string[]; showCommunity: boolean; onShowCommunity: (value: boolean) => void;
  current: number | undefined; loading: boolean; error: boolean; more: boolean; loadingMore: boolean;
  onMore: () => void; onRefresh: () => void; onFocus: (call: ChartCall) => void;
}) {
  const [busy, setBusy] = useState(false);
  const remove = useServerFn(removeChartCall), follow = useServerFn(followCallAuthor);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't finish this action."); }
    finally { setBusy(false); }
  };
  const shown = calls;
  return <div className="flex min-h-0 flex-1 flex-col overflow-y-auto text-sm">
    <div className="space-y-3 border-b border-border p-3">
      <div className="flex items-center justify-between gap-2"><label htmlFor="community-visible" className="flex items-center gap-2 text-xs font-semibold"><Users className="h-4 w-4" /> Show community</label><Switch id="community-visible" checked={showCommunity} onCheckedChange={onShowCommunity} disabled={!userId} /></div>
    </div>
    <div className="flex items-center justify-between gap-1 border-b border-border px-3 py-2">
      <span className="text-xs font-semibold">Community calls · {shown.length}{more ? "+" : ""}</span>
    </div>
    {loading && userId ? <p className="p-4 text-xs text-muted-foreground">Loading calls…</p> : error ? <p role="alert" className="p-4 text-xs text-down">Couldn't load posts. Try again in a moment.</p> : !shown.length ? <p className="p-4 text-xs text-muted-foreground">{userId ? "No community calls yet." : "Sign in to view community calls."}</p> : shown.map(call => {
      const onCurrentChart = call.token_a === a && call.token_b === b;
      const pnl = onCurrentChart ? callReturn(call.ratio_at_call, current) : null;
      return <article key={call.id} className="border-b border-border p-3">
        <div className="flex items-center justify-between gap-1"><a href={call.tweet_url} target="_blank" rel="noreferrer" className="min-w-0 truncate font-semibold text-primary">𝕏 @{call.author_handle}</a><Button size="sm" variant="ghost" className="h-6 px-1 text-[10px]" disabled={busy} onClick={() => void run(async () => { await follow({ data: { authorId: call.author_id, follow: !followed.includes(call.author_id) } }); onRefresh(); })}>{followed.includes(call.author_id) ? "Following" : "Follow calls"}</Button></div>
        <Button variant="ghost" className="mt-1 h-auto w-full min-w-0 flex-col items-start gap-1 whitespace-normal px-0 py-1 text-left" aria-label={`Open chart for post by ${call.author_handle}: $${call.symbol_a} / $${call.symbol_b}`} onClick={() => onFocus(call)}>
          <span className="text-[10px] font-semibold text-primary">${call.symbol_a} / ${call.symbol_b}</span>
          <time className="text-[10px] font-normal text-muted-foreground">{new Date(call.posted_at).toISOString().slice(0, 16).replace("T", " ")} UTC</time>
          <span className="mt-1 w-full break-words text-xs font-normal leading-relaxed">{call.text}</span>
        </Button>
        <div className="mt-2 flex items-center justify-between gap-1"><span title={call.price_sample_at ? `Relative return of $${call.symbol_a} / $${call.symbol_b}; entry sample ${call.price_sample_at}. Not a realised trade.` : "Five-minute entry price history is unavailable."} className={`text-xs font-semibold ${pnl == null ? "text-muted-foreground" : pnl >= 0 ? "text-up" : "text-down"}`}>{!onCurrentChart ? "" : pnl == null ? "Entry price unavailable" : `${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}% since call`}</span><div className="flex gap-1"><Button variant="ghost" size="icon" className="h-6 w-6" title="Open post on chart" aria-label="Open post on chart" onClick={() => onFocus(call)}><ExternalLink /></Button>{call.user_id === userId ? <Button size="icon" variant="ghost" className="h-6 w-6" title="Remove pin" aria-label="Remove pin" disabled={busy} onClick={() => void run(async () => { await remove({ data: { id: call.id } }); onRefresh(); })}><Trash2 /></Button> : null}</div></div>
      </article>;
    })}
    {more ? <Button size="sm" variant="ghost" disabled={loadingMore} onClick={onMore}>{loadingMore ? "Loading…" : "Load older posts"}</Button> : null}
  </div>;
}