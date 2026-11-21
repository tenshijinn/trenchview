import { useEffect, useState } from "react";
import { Copy, Download, Globe, Image as ImageIcon, RefreshCw, X as Close } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { copyChartImage, downloadChartImage } from "@/lib/chart-snapshot";
import { XIcon } from "./XIcon";

export function ShareCallDialog({ open, onClose, a, b, symbolA, symbolB, image, capturing, onCapture }: {
  open: boolean; onClose: () => void; a: string; b: string; symbolA: string; symbolB: string;
  image: string | null; capturing: boolean; onCapture: () => void; connected?: boolean; member?: boolean;
  onPublished?: () => void;
}) {
  const [text, setText] = useState("");
  const [attach, setAttach] = useState(true);
  useEffect(() => { if (open) { setText(`Watching $${symbolA} vs $${symbolB} on TrenchView.\n\nhttps://trenchview.app/app?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`); setAttach(true); } }, [open, a, b, symbolA, symbolB]);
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
      <div className="flex items-center justify-between px-4 pt-3">
        <button aria-label="Close" onClick={onClose} className="rounded-full p-2 hover:bg-muted"><Close className="h-5 w-5" /></button>
        <span className="text-sm font-semibold text-primary">TrenchView</span>
      </div>
      <DialogTitle className="sr-only">Post your call on X</DialogTitle>
      <DialogDescription className="sr-only">${symbolA} / ${symbolB}</DialogDescription>
      <div className="flex gap-3 px-4 pt-2">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted"><XIcon className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <span className="inline-flex rounded-full border border-primary/50 px-3 py-0.5 text-xs font-bold text-primary">Everyone</span>
          <textarea aria-label="Your call" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={280} className="mt-2 w-full resize-none border-0 bg-transparent text-lg leading-snug outline-none placeholder:text-muted-foreground" placeholder="What's your call?" />
          {attach ? <div className="relative mt-1 overflow-hidden rounded-2xl border border-border bg-panel">
            {capturing ? <p className="p-8 text-center text-sm text-muted-foreground">Preparing chart image…</p> : image ? <img src={image} alt={`Chart of ${symbolA} against ${symbolB}`} className="max-h-80 w-full object-contain" /> : <p className="p-8 text-center text-sm text-muted-foreground">Chart image not ready.</p>}
            <button onClick={() => void copy()} disabled={!image} className="absolute left-2 top-2 rounded-full bg-background/80 px-3 py-1 text-xs font-bold backdrop-blur hover:bg-background">Copy image</button>
            <button aria-label="Remove image" onClick={() => setAttach(false)} className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 backdrop-blur hover:bg-background"><Close className="h-4 w-4" /></button>
          </div> : null}
          <p className="mt-3 flex items-center gap-1.5 border-b border-border pb-3 text-sm font-bold text-primary"><Globe className="h-4 w-4" /> Everyone can reply</p>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3 pl-[68px]">
        <div className="min-w-0">
          <p className="mb-1 truncate text-xs text-muted-foreground">Copy or Download your chart before you post</p>
          <div className="flex items-center gap-1 text-primary">
            <button aria-label="Attach chart" title="Attach chart" onClick={() => { setAttach(true); if (!image) onCapture(); }} className="rounded-full p-1.5 hover:bg-primary/10"><ImageIcon className="h-4 w-4" /></button>
            <button aria-label="Copy image" title="Copy image" disabled={!image} onClick={() => void copy()} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><Copy className="h-4 w-4" /></button>
            <button aria-label="Download PNG" title="Download PNG" disabled={!image} onClick={() => { if (image) downloadChartImage(image, `TrenchView-${symbolA}-${symbolB}.png`); }} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><Download className="h-4 w-4" /></button>
            <button aria-label="Refresh image" title="Refresh image" disabled={capturing} onClick={onCapture} className="rounded-full p-1.5 hover:bg-primary/10 disabled:opacity-40"><RefreshCw className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <svg width="20" height="20" viewBox="0 0 24 24" className="-rotate-90 shrink-0"><circle cx="12" cy="12" r="9" fill="none" className="stroke-border" strokeWidth="2" /><circle cx="12" cy="12" r="9" fill="none" className={over ? "stroke-destructive" : "stroke-primary"} strokeWidth="2" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} /></svg>
          <span className="h-5 w-px shrink-0 bg-border" />
          <button onClick={() => void post()} disabled={!text.trim()} className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-foreground px-5 py-2 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50"><XIcon className="h-4 w-4 shrink-0" /> Post Your Call</button>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
