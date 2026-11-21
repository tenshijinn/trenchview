import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { startXConnect, completeXConnect, disconnectX } from "@/lib/x.functions";
import { importChartCall, removeChartCall, followCallAuthor } from "@/lib/community.functions";
import { callReturn, type ChartCall } from "@/lib/community";
import { XIcon } from "./XIcon";

function waitForX(popup: Window): Promise<{ code: string; state: string }> {
  return new Promise((resolve, reject) => {
    let poll = 0;
    const cleanup = () => { window.removeEventListener("message", onMessage); window.clearInterval(poll); };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== popup || event.data?.connectorId !== "x") return;
      if (!["xOAuthComplete", "xOAuthFailed"].includes(event.data?.type)) return;
      cleanup();
      if (event.data.type === "xOAuthComplete" && typeof event.data.code === "string" && typeof event.data.state === "string") resolve({ code: event.data.code, state: event.data.state });
      else reject(new Error("X connection wasn't completed. Please try again."));
    };
    window.addEventListener("message", onMessage);
    poll = window.setInterval(() => { if (popup.closed) { cleanup(); reject(new Error("X connection window closed.")); } }, 500);
  });
}

export function CommunityPanel({ a, b, symbolA, symbolB, member, userId, calls, followed, showCommunity, onShowCommunity, account, accountError, accountLoading, current, loading, error, more, loadingMore, onMore, onRefresh, onAccountRefresh, onShare, onFocus }: {
  a: string; b: string; symbolA: string; symbolB: string; member: boolean; userId: string | undefined;
  calls: ChartCall[]; followed: string[]; showCommunity: boolean; onShowCommunity: (value: boolean) => void;
  account: { connected: boolean; handle: string } | undefined; accountError: string; accountLoading: boolean;
  current: number | undefined; loading: boolean; error: boolean; more: boolean; loadingMore: boolean;
  onMore: () => void; onRefresh: () => void; onAccountRefresh: () => Promise<unknown>;
  onShare: () => void; onFocus: (call: ChartCall) => void;
}) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const start = useServerFn(startXConnect), complete = useServerFn(completeXConnect), disconnect = useServerFn(disconnectX);
  const importPost = useServerFn(importChartCall), remove = useServerFn(removeChartCall), follow = useServerFn(followCallAuthor);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't finish this action."); }
    finally { setBusy(false); }
  };
  const connect = () => {
    const popup = window.open("", "trenchview-x-connect", "width=600,height=720");
    if (!popup) { toast.error("Allow popups to connect your X account."); return; }
    void run(async () => {
      try {
        const result = await start();
        const waiting = waitForX(popup);
        popup.location.href = result.authorizationUrl;
        await complete({ data: await waiting });
        await onAccountRefresh();
        toast.success("Connected to X.");
      } finally { popup.close(); }
    });
  };
  const shown = calls;
  return <div className="flex min-h-0 flex-1 flex-col overflow-y-auto text-sm">
    <div className="space-y-3 border-b border-border p-3">
      <div className="flex items-center justify-between gap-2"><label htmlFor="community-visible" className="flex items-center gap-2 text-xs font-semibold"><Users className="h-4 w-4" /> Show community</label><Switch id="community-visible" checked={showCommunity} onCheckedChange={onShowCommunity} disabled={!userId} /></div>
      <Button className="w-full" onClick={onShare}><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</Button>
      {!member ? <p className="text-xs text-muted-foreground"><a href="/pricing" className="text-primary">Sign in with membership</a> to pin posts and follow calls.</p> : <>
        {account?.connected ? <div className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate text-primary">𝕏 @{account.handle}</span><Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => { await disconnect(); await onAccountRefresh(); toast.success("Disconnected X."); })}>Disconnect</Button></div> : <Button variant="outline" className="w-full" disabled={busy || accountLoading} onClick={connect}>{busy ? "Connecting…" : accountError ? "Reconnect X" : "Connect your X account"}</Button>}
        {accountError ? <p role="alert" className="text-xs text-down">{accountError}</p> : null}
        <form className="space-y-2 border-t border-border pt-3" onSubmit={e => { e.preventDefault(); void run(async () => { const call = await importPost({ data: { a, b, url } }); setUrl(""); onRefresh(); onFocus(call); toast.success("X post verified and pinned."); }); }}>
          <label htmlFor="existing-post" className="text-xs font-semibold">Add an existing post</label>
          <Input id="existing-post" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://x.com/…/status/…" className="text-xs" />
          <Button type="submit" size="sm" variant="outline" className="w-full" disabled={busy || !account?.connected || !url}><XIcon className="h-4 w-4 shrink-0" /> Add Post to Chart</Button>
        </form>
      </>}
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