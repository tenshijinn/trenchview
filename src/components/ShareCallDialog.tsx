import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Download, ExternalLink, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { copyChartImage, downloadChartImage } from "@/lib/chart-snapshot";
import { publishChartCall } from "@/lib/community.functions";
import { containsPair } from "@/lib/community";

export function ShareCallDialog({ open, onClose, a, b, symbolA, symbolB, image, capturing, onCapture, connected, member, onPublished }: {
  open: boolean; onClose: () => void; a: string; b: string; symbolA: string; symbolB: string;
  image: string | null; capturing: boolean; onCapture: () => void; connected: boolean; member: boolean;
  onPublished: () => void;
}) {
  const [text, setText] = useState("");
  const [backingB, setBackingB] = useState(false);
  const [attach, setAttach] = useState(true);
  const [busy, setBusy] = useState(false);
  const [postedUrl, setPostedUrl] = useState("");
  const publish = useServerFn(publishChartCall);
  useEffect(() => { if (open) { setText(`Watching $${symbolA} vs $${symbolB} on TrenchView.\n\nhttps://trenchview.app/app?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`); setPostedUrl(""); } }, [open, a, b, symbolA, symbolB]);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't share this chart."); } finally { setBusy(false); } };
  return <Dialog open={open} onOpenChange={value => { if (!value && !busy) onClose(); }}>
    <DialogContent className="max-h-[90svh] w-[calc(100%-24px)] max-w-2xl overflow-y-auto rounded-lg bg-card p-4 sm:p-6">
      <div className="pr-8"><DialogTitle>Share a call on 𝕏</DialogTitle><DialogDescription className="mt-2">${symbolA} / ${symbolB} · TrenchView</DialogDescription></div>
      <div className="flex min-h-32 items-center justify-center overflow-hidden rounded-md border border-border bg-panel">
        {capturing ? <p className="p-6 text-sm text-muted-foreground">Preparing chart image…</p> : image ? <img src={image} alt={`Chart of ${symbolA} against ${symbolB} with expanded X posts`} className="max-h-80 w-full object-contain" /> : <p className="p-6 text-sm text-muted-foreground">Chart image not ready.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={!image || busy} onClick={() => void act(async () => { if (image) { await copyChartImage(image); toast.success("Chart image copied."); } })}><Copy /> Copy image</Button>
        <Button variant="outline" size="sm" disabled={!image} onClick={() => { if (image) downloadChartImage(image, `TrenchView-${symbolA}-${symbolB}.png`); }}><Download /> Download PNG</Button>
        <Button variant="ghost" size="icon" title="Refresh image" aria-label="Refresh image" disabled={capturing} onClick={onCapture}><RefreshCw /></Button>
      </div>
      <label htmlFor="call-text" className="text-sm font-semibold">Your call</label>
      <textarea id="call-text" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={280} className="w-full resize-y rounded-md border border-border bg-background p-3 text-sm outline-none focus:border-primary" />
      <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1" aria-label="Call direction">{[false, true].map(value => <Button key={String(value)} size="sm" variant={backingB === value ? "secondary" : "ghost"} aria-pressed={backingB === value} onClick={() => setBackingB(value)}>Backing ${value ? symbolB : symbolA}</Button>)}</div><span className="text-xs text-muted-foreground">{text.length}/280</span></div>
      <label className="flex items-center justify-between text-xs" htmlFor="attach-chart">Attach chart image<Switch id="attach-chart" checked={attach} onCheckedChange={setAttach} /></label>
      {!connected ? <p className="text-xs text-muted-foreground">{member ? "Connect your X account in Community before posting directly." : "Direct posting and saved pins require membership."}</p> : null}
      {postedUrl ? <a href={postedUrl} target="_blank" rel="noreferrer" className="break-all text-sm text-primary">View published post ↗</a> : null}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={() => { window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer"); toast("Paste the copied chart image into X, then import the published link to pin it."); }}><ExternalLink /> Open X draft</Button>
        <Button disabled={busy || capturing || !member || !connected || Boolean(postedUrl) || !containsPair(text, symbolA, symbolB) || (attach && !image)} onClick={() => void act(async () => {
          const result = await publish({ data: { a, b, text, backingB, ...(attach && image ? { image } : {}) } });
          setPostedUrl(result.url);
          if (result.warning) toast.warning(result.warning); else toast.success("Posted on X and pinned to the chart.");
          onPublished();
        })}><Send /> {busy ? "Posting…" : "Post & pin on X"}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}