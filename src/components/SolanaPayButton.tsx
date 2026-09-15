import { useState } from "react";
import { verifySolanaPayment } from "@/lib/account.functions";

const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

type Phantom = {
  isPhantom?: boolean;
  publicKey?: { toString(): string } | null;
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signAndSendTransaction(tx: unknown): Promise<{ signature: string }>;
};

export function SolanaPayButton({
  payTo,
  amount,
  onPaid,
}: {
  payTo: string | null;
  amount: number;
  onPaid: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (!payTo) {
    return (
      <p className="text-sm text-muted-foreground">
        Wallet payments aren’t switched on yet — use card checkout for now.
      </p>
    );
  }

  async function pay() {
    setError(null);
    setNote(null);
    const provider = (window as unknown as { solana?: Phantom }).solana;
    if (!provider?.isPhantom) {
      setError("No Solana wallet found. Install Phantom, then try again.");
      return;
    }
    setBusy(true);
    try {
      // Loaded from a CDN at click time: these packages are browser-only and
      // cannot be bundled into the edge server build.
      const web3Url = "https://esm.sh/@solana/web3.js@1.98.0";
      const splUrl = "https://esm.sh/@solana/spl-token@0.4.9?deps=@solana/web3.js@1.98.0";
      const [web3, spl] = (await Promise.all([
        import(/* @vite-ignore */ web3Url),
        import(/* @vite-ignore */ splUrl),
      ])) as [any, any];
      const { Connection, PublicKey, Transaction } = web3;
      const { publicKey } = await provider.connect();
      const payer = new PublicKey(publicKey.toString());
      const mint = new PublicKey(USDC_MINT);
      const recipient = new PublicKey(payTo!);
      const connection = new Connection("https://api.mainnet-beta.solana.com", "confirmed");

      const from = spl.getAssociatedTokenAddressSync(mint, payer);
      const to = spl.getAssociatedTokenAddressSync(mint, recipient, true);
      const tx = new Transaction();
      if (!(await connection.getAccountInfo(to))) {
        tx.add(spl.createAssociatedTokenAccountInstruction(payer, to, recipient, mint));
      }
      tx.add(
        spl.createTransferCheckedInstruction(
          from,
          mint,
          to,
          payer,
          BigInt(Math.round(amount * 1_000_000)),
          6,
        ),
      );
      tx.feePayer = payer;
      tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

      const { signature } = await provider.signAndSendTransaction(tx);
      setNote("Payment sent — confirming on-chain…");
      await connection.confirmTransaction(signature, "confirmed");

      for (let i = 0; i < 6; i++) {
        const res = await verifySolanaPayment({ data: { signature } });
        if ("ok" in res) {
          onPaid();
          setNote("Membership active for 30 days.");
          return;
        }
        if (!res.error.includes("not found")) {
          setError(res.error);
          return;
        }
        await new Promise((r) => setTimeout(r, 4000));
      }
      setError("Payment sent but not confirmed yet. Refresh in a minute.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Wallet payment failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        onClick={() => void pay()}
        disabled={busy}
        className="w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-sm font-semibold transition-colors hover:border-primary disabled:opacity-60"
      >
        {busy ? "Waiting for wallet…" : `Pay $${amount} USDC with Phantom`}
      </button>
      <p className="text-xs text-muted-foreground">
        30-day pass. Does not renew automatically.
      </p>
      {note && <p className="text-xs text-up">{note}</p>}
      {error && <p className="text-xs text-down">{error}</p>}
    </div>
  );
}
