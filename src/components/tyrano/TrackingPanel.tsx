import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addTrackedWallet, removeTrackedWallet, type Tracking } from "@/lib/tracking.functions";
import { compactUsd, shortAddress } from "@/lib/tracking";

/** Side-panel list of tracked Solana wallets (Tyranno Trenches beta). */
export function TrackingPanel({ data, loading, error, signedIn, tokens, onChanged }: {
  data: Tracking | undefined; loading: boolean; error: boolean; signedIn: boolean;
  tokens: { id: string; symbol: string }[]; onChanged: () => void;
}) {
  const add = useServerFn(addTrackedWallet), remove = useServerFn(removeTrackedWallet);
  const [label, setLabel] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const result = await add({ data: { label, address } });
      if (result.error) toast.error(result.error);
      else { setLabel(""); setAddress(""); onChanged(); }
    } catch {
      toast.error("Enter a name and a valid Solana wallet address.");
    } finally { setBusy(false); }
  };
  const drop = async (walletAddress: string) => {
    try {
      const result = await remove({ data: { address: walletAddress } });
      if (result.error) toast.error(result.error); else onChanged();
    } catch { toast.error("Couldn't remove this wallet. Please retry."); }
  };
  const input = "min-w-0 rounded-lg border border-border bg-card px-2.5 py-1.5 text-sm outline-none focus:border-primary";
  return <div className="flex min-h-0 flex-1 flex-col">
    <p className="px-3 pt-2 text-[10px] text-muted-foreground"><span className="mr-1 rounded bg-primary/15 px-1 py-0.5 font-semibold uppercase text-primary">Beta</span>Solana wallets. When one holds a charted token, it shows at the bottom of the chart.</p>
    {signedIn ? <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 p-2">
      <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="Name" aria-label="Wallet name" className={`${input} col-span-2`} />
      <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Solana wallet address" aria-label="Solana wallet address" className={input} />
      <Button type="submit" size="sm" disabled={busy || !label.trim() || !address.trim()} className="h-auto gap-1"><Plus /> Track</Button>
    </form> : <p className="mx-2 my-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">Sign in to track your own wallets or remove the built-in ones.</p>}
    <div className="min-h-0 flex-1 overflow-y-auto">
      {loading && !data ? <p className="px-3 py-4 text-xs text-muted-foreground">Loading wallets…</p>
        : error && !data ? <p className="px-3 py-4 text-xs text-muted-foreground">Wallet data is unavailable right now.</p>
        : !data?.wallets.length ? <p className="px-3 py-4 text-xs text-muted-foreground">No wallets tracked. Add one above.</p>
        : data.wallets.map((w) => {
          const held = tokens.filter((t) => data.holders[t.id]?.some((h) => h.address === w.address));
          return <div key={w.address} className="group flex items-start gap-2 px-3 py-2 hover:bg-card">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-semibold">{w.label}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{w.totalUsd !== null ? compactUsd(w.totalUsd) : "—"}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <a href={`https://solscan.io/account/${w.address}`} target="_blank" rel="noreferrer" title={w.address} className="shrink-0 hover:text-foreground">{shortAddress(w.address)}</a>
                <span className="min-w-0 truncate">{w.top.map((t) => t.symbol).join(" · ")}</span>
              </div>
              {held.length ? <div className="mt-1 flex flex-wrap gap-1">{held.map((t) => <span key={t.id} className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">Holds {t.symbol}</span>)}</div> : null}
            </div>
            {signedIn ? <Button variant="ghost" size="icon" onClick={() => drop(w.address)} aria-label={`Stop tracking ${w.label}`} className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"><X className="h-3.5 w-3.5" /></Button> : null}
          </div>;
        })}
    </div>
    <p className="border-t border-border px-3 py-1.5 text-[10px] leading-snug text-muted-foreground">Built-in names follow public wallet trackers and aren't confirmed by the wallets' owners. Balances cover each wallet's 100 largest holdings.</p>
  </div>;
}
