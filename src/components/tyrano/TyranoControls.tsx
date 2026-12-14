import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DinosaurIcon({ className = "h-5 w-5" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M1.2 15.2 C4 14.6 6.5 13.4 8.6 11.6 C9.6 10.7 10.6 9.6 11.4 8.4 L12 5.6 C12.2 4.5 13 3.8 14.1 3.8 H20.6 C21.6 3.8 22.4 4.6 22.4 5.6 V7.4 H19.2 V8.2 H21.6 V9.4 H17.2 C16.2 9.4 15.5 10 15.2 10.9 L14.9 12 H16.6 V13 H15.4 L14.6 13.6 C14.4 15 13.6 16.1 12.6 16.8 L13.2 19.4 H14.8 V20.4 H11.6 L10.8 17.4 C10.4 17.5 10 17.5 9.6 17.5 L9.4 19.4 H10.8 V20.4 H7.8 L8 17 C6.4 16.4 4.2 15.9 1.2 15.2 Z M17.15 5.6 A.75 .75 0 1 0 15.65 5.6 A.75 .75 0 1 0 17.15 5.6 Z" /></svg>;
}

export function TyranoToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  // Each switch-on replays the streak that runs once around the button's border.
  const [zap, setZap] = useState(0);
  return <Button variant={active ? "default" : "outline"} size="sm" onClick={() => { if (!active) setZap((n) => n + 1); onToggle(); }} aria-pressed={active} aria-label="Tyranno Trenches mode" title="Tyranno Trenches mode" className="relative shrink-0 gap-2 transition-transform active:scale-95">
    <DinosaurIcon /><span className="max-lg:hidden">Tyranno Trenches</span>
    {zap && active ? <span key={zap} data-testid="tyranno-zap" className="tv-zap" aria-hidden="true"><i /></span> : null}
  </Button>;
}

export function AssetKindSwitch({ kind, onChange }: { kind: "tokens" | "lps"; onChange: (kind: "tokens" | "lps") => void }) {
  return <div role="group" aria-label="Asset type" className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5 max-sm:w-full max-sm:rounded-full max-sm:p-1">
    <Button size="sm" variant={kind === "tokens" ? "default" : "ghost"} aria-pressed={kind === "tokens"} onClick={() => onChange("tokens")} className="h-8 px-2.5 max-sm:h-9 max-sm:flex-1 max-sm:rounded-full">Tokens</Button>
    <Button size="sm" variant={kind === "lps" ? "default" : "ghost"} aria-pressed={kind === "lps"} onClick={() => onChange("lps")} className="h-8 px-2.5 max-sm:h-9 max-sm:flex-1 max-sm:rounded-full">LPs</Button>
  </div>;
}