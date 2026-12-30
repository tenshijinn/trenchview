import { Clapperboard, Download, Film, MousePointerClick, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { REPLAY_MIN_INDEX, REPLAY_SPEEDS, type ClipKind } from "@/lib/chart-replay";

const ICON_BUTTON = "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:border-primary disabled:opacity-50";

export type ReplaySaving = { kind: ClipKind; progress: number };

/** Playback controls for candle replay; sits in the page flow so it shrinks the chart instead of covering it. */
export function ChartReplayBar({ count, index, dateLabel, playing, speed, picking, saving, onPick, onStep, onSeek, onPlay, onSpeed, onSave, onCancelSave, onExit }: {
  count: number;
  /** Index of the newest candle on screen. */
  index: number;
  dateLabel: string;
  playing: boolean;
  speed: number;
  picking: boolean;
  saving: ReplaySaving | null;
  onPick: () => void;
  onStep: (by: number) => void;
  onSeek: (index: number) => void;
  onPlay: () => void;
  onSpeed: (speed: number) => void;
  onSave: (kind: ClipKind) => void;
  onCancelSave: () => void;
  onExit: () => void;
}) {
  const last = count - 1;
  const atEnd = index >= last;
  const busy = saving !== null;
  if (busy) {
    const percent = Math.round(saving.progress * 100);
    return (
      <div data-snapshot-exclude="true" role="group" aria-label="Candle replay" className="flex shrink-0 items-center gap-3 border-t border-border bg-panel px-3 py-2">
        <Film className="h-4 w-4 shrink-0 text-primary" />
        <p role="status" className="shrink-0 text-[13px] font-semibold">Saving {saving.kind === "mp4" ? "video" : "GIF"}… {percent}%</p>
        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-border" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
        <button onClick={onCancelSave} className="shrink-0 rounded-lg border border-border bg-card px-3 py-1.5 text-[13px] font-semibold hover:border-primary">Cancel</button>
      </div>
    );
  }
  return (
    <div data-snapshot-exclude="true" role="group" aria-label="Candle replay" className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-border bg-panel px-3 py-2 max-sm:gap-x-1.5">
      <button onClick={onPick} aria-pressed={picking} title="Pick the starting candle on the chart" aria-label="Pick the starting candle on the chart"
        className={`${ICON_BUTTON} ${picking ? "border-primary bg-primary/15 text-primary" : ""}`}>
        <MousePointerClick className="h-4 w-4" />
      </button>
      <button onClick={() => onStep(-1)} disabled={index <= REPLAY_MIN_INDEX} title="Back one candle" aria-label="Back one candle" className={ICON_BUTTON}><SkipBack className="h-4 w-4" /></button>
      <button onClick={onPlay} disabled={atEnd} title={playing ? "Pause" : "Play"} aria-label={playing ? "Pause replay" : "Play replay"}
        className={`${ICON_BUTTON} border-primary bg-primary text-primary-foreground hover:opacity-90`}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </button>
      <button onClick={() => onStep(1)} disabled={atEnd} title="Forward one candle" aria-label="Forward one candle" className={ICON_BUTTON}><SkipForward className="h-4 w-4" /></button>
      <div role="group" aria-label="Replay speed" className="flex shrink-0 overflow-hidden rounded-lg border border-border">
        {REPLAY_SPEEDS.map((s) => (
          <button key={s} onClick={() => onSpeed(s)} aria-pressed={speed === s}
            className={`h-9 px-2 text-[12px] font-semibold max-sm:px-1.5 transition-colors ${speed === s ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}>
            {s}×
          </button>
        ))}
      </div>
      <input type="range" aria-label="Replay position" min={REPLAY_MIN_INDEX} max={Math.max(REPLAY_MIN_INDEX, last)} step={1} value={Math.max(REPLAY_MIN_INDEX, index)}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="h-9 min-w-[120px] flex-1 cursor-pointer accent-primary max-sm:order-2" />
      <p className="min-w-0 shrink truncate font-mono text-[12px] text-muted-foreground max-sm:order-2" aria-live="off">
        {picking ? "Pick a starting candle" : dateLabel}
      </p>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button disabled={atEnd} title={atEnd ? "Move back to where the clip should start" : "Save this replay from here to the latest candle"}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[13px] font-semibold transition-colors hover:border-primary disabled:opacity-50 max-sm:order-2">
            <Download className="h-4 w-4" /> Save clip
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuItem onSelect={() => onSave("mp4")} className="items-start gap-2.5">
            <Clapperboard className="mt-0.5 h-4 w-4 shrink-0" />
            <span><span className="block font-semibold">Video (MP4)</span><span className="block text-xs text-muted-foreground">Best for X · sharp and small</span></span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onSave("gif")} className="items-start gap-2.5">
            <Film className="mt-0.5 h-4 w-4 shrink-0" />
            <span><span className="block font-semibold">GIF</span><span className="block text-xs text-muted-foreground">Loops automatically · kept under 15 MB</span></span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <button onClick={onExit} title="Exit replay" aria-label="Exit replay" className={`${ICON_BUTTON} max-sm:ml-auto`}><X className="h-4 w-4" /></button>
    </div>
  );
}
