import { useEffect, useState } from "react";
import { Copy, Download, Globe, Image as ImageIcon, RefreshCw, X as Close } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { startXConnect, completeXConnect } from "@/lib/x.functions";
import { importChartCall } from "@/lib/community.functions";
import type { ChartCall } from "@/lib/community";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { copyChartImage, downloadChartImage } from "@/lib/chart-snapshot";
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

export function ShareCallDialog({ open, onClose, a, b, symbolA, symbolB, image, capturing, onCapture, member, account, accountLoading, accountError, onAccountRefresh, onImported }: {
  open: boolean; onClose: () => void; a: string; b: string; symbolA: string; symbolB: string;
  image: string | null; capturing: boolean; onCapture: () => void; member: boolean;
  account: { connected: boolean; handle: string } | undefined; accountLoading: boolean; accountError: string;
  onAccountRefresh: () => Promise<unknown>; onImported: (call: ChartCall) => void;
}) {
  const [tab, setTab] = useState("post");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const start = useServerFn(startXConnect), complete = useServerFn(completeXConnect);
  const importPost = useServerFn(importChartCall);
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
  const [text, setText] = useState("");
  const [attach, setAttach] = useState(true);
  useEffect(() => { if (open) { setTab("post"); setUrl(""); setText(`Watching $${symbolA} vs $${symbolB} on TrenchView.\n\nhttps://trenchview.app/app?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`); setAttach(true); } }, [open, a, b, symbolA, symbolB]);
  const pct = Math.min(1, text.length / 280);
  const over = text.length > 260;
  const copy = async () => { if (!image) return; try { await copyChartImage(image); toast.success("Chart copied to clipboard."); } catch { toast.error("Couldn't copy the image — use download instead."); } };
  const post = async () => {
    const w = window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    if (attach && image) { try { await copyChartImage(image); toast.success("Chart copied! Paste it into your post (Cmd/Ctrl+V)."); } catch { toast("Download the chart and attach it on X."); } }
    if (!w) toast("Allow pop-ups to open X.");
  };
  const C = 2 * Math.PI * 9;
  return <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
    <DialogContent className="max-h-[90svh] w-[calc(100%-24px)] max-w-xl gap-0 overflow-y-auto rounded-2xl border-border bg-background p-0 [&>button]:hidden">
      <Tabs value={tab} onValueChange={setTab} className="min-w-0">
      <div className="flex items-center justify-between gap-2 px-3 pt-3 sm:px-4">
        <Button variant="ghost" size="icon" aria-label="Close" onClick={onClose} className="shrink-0 rounded-full"><Close /></Button>
        <TabsList aria-label="Posting options" className="h-auto bg-transparent p-0">
          <TabsTrigger value="post" className="px-2 text-xs sm:px-3 sm:text-sm data-[state=active]:bg-muted data-[state=active]:text-primary">Post Now</TabsTrigger>
          <span aria-hidden="true" className="text-muted-foreground">|</span>
          <TabsTrigger value="existing" className="px-2 text-xs sm:px-3 sm:text-sm data-[state=active]:bg-muted data-[state=active]:text-primary">Add an existing post</TabsTrigger>
        </TabsList>
      </div>
      <DialogTitle className="sr-only">Post your call on X</DialogTitle>
      <DialogDescription className="sr-only">${symbolA} / ${symbolB}</DialogDescription>
      <TabsContent value="post" className="mt-0">
      <div className="flex gap-3 px-4 pt-2">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"><XIcon className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <span className="inline-flex rounded-full border border-primary/50 px-3 py-0.5 text-xs font-bold text-primary">Everyone</span>
          <textarea aria-label="Your call" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={280} className="mt-2 w-full resize-none border-0 bg-transparent text-lg leading-snug outline-none placeholder:text-muted-foreground" placeholder="What's your call?" />
          {attach ? <div className="relative mt-1 overflow-hidden rounded-2xl border border-border bg-panel">
            {capturing ? <p className="p-8 text-center text-sm text-muted-foreground">Preparing chart image…</p> : image ? <img src={image} alt={`Chart of ${symbolA} against ${symbolB}`} className="max-h-80 w-full object-contain" /> : <p className="p-8 text-center text-sm text-muted-foreground">Chart image not ready.</p>}
            <Button variant="ghost" size="sm" onClick={() => void copy()} disabled={!image} className="absolute left-2 top-2 rounded-full bg-background/80 px-3 py-1 text-xs font-bold backdrop-blur hover:bg-background">Copy image</Button>
            <Button variant="ghost" size="icon" aria-label="Remove image" onClick={() => setAttach(false)} className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 backdrop-blur hover:bg-background"><Close className="h-4 w-4" /></Button>
          </div> : null}
          <p className="mt-3 flex items-center gap-1.5 border-b border-border pb-3 text-sm font-bold text-primary"><Globe className="h-4 w-4" /> Everyone can reply</p>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 sm:pl-[68px]">
        <div className="min-w-0">
          <p className="mb-1 text-xs text-muted-foreground">Copy or Download your chart before you post</p>
          <div className="flex items-center gap-1 text-primary">
            <Button variant="ghost" size="icon" aria-label="Attach chart" title="Attach chart" onClick={() => { setAttach(true); if (!image) onCapture(); }} className="rounded-full p-1.5 hover:bg-primary/10"><ImageIcon className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Copy image" title="Copy image" disabled={!image} onClick={() => void copy()} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><Copy className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Download PNG" title="Download PNG" disabled={!image} onClick={() => { if (image) downloadChartImage(image, `TrenchView-${symbolA}-${symbolB}.png`); }} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><Download className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Refresh image" title="Refresh image" disabled={capturing} onClick={onCapture} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><RefreshCw className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <svg width="20" height="20" viewBox="0 0 24 24" className="-rotate-90 shrink-0"><circle cx="12" cy="12" r="9" fill="none" className="stroke-border" strokeWidth="2" /><circle cx="12" cy="12" r="9" fill="none" className={over ? "stroke-destructive" : "stroke-primary"} strokeWidth="2" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} /></svg>
          <span className="h-5 w-px shrink-0 bg-border" />
          <Button onClick={() => void post()} disabled={!text.trim()} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-foreground px-5 py-2 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50"><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</Button>
        </div>
      </div>
      </TabsContent>
      <TabsContent value="existing" className="mt-0 px-5 pb-6 pt-5 sm:px-6">
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          void run(async () => {
            const call = await importPost({ data: { a, b, url } });
            setUrl(""); onImported(call); onClose(); toast.success("X post verified and pinned.");
          });
        }}>
          <label htmlFor="existing-post" className="block text-base font-semibold">Add an existing post</label>
          <Input id="existing-post" type="url" required value={url} onChange={e => setUrl(e.target.value)} placeholder="https://x.com/…/status/…" className="h-12 rounded-2xl bg-transparent px-4 text-base" />
          <Button type="submit" variant="outline" className="h-11 w-full rounded-2xl text-sm font-semibold" disabled={busy || !member || !account?.connected || !url.trim()}><XIcon />{busy ? "Adding post…" : "Add Post to Chart"}</Button>
          {!member ? <p className="text-xs text-muted-foreground"><a href="/pricing" className="text-primary">Sign in with membership</a> to add posts to your chart.</p> : !account?.connected ? <Button type="button" variant="ghost" className="w-full text-primary" disabled={busy || accountLoading} onClick={connect}>{busy ? "Connecting…" : accountError ? "Reconnect X" : "Connect your X account"}</Button> : null}
          {member && accountError ? <p role="alert" className="text-xs text-down">{accountError}</p> : null}
        </form>
      </TabsContent>
      </Tabs>
    </DialogContent>
  </Dialog>;
}
