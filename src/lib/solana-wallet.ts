/** Passive browser wallet hints only. Never expose connection/signing methods to the chart. */
type StandardWallet = { name: string; icon: string; chains: readonly string[]; features: Record<string, unknown> };

export type SolanaWallet = { name: string; icon: string | null };

const usable = (wallet: StandardWallet) =>
  typeof wallet?.name === "string" && Array.isArray(wallet.chains) && wallet.chains.some((chain) => String(chain).startsWith("solana:"))
  && Boolean(wallet.features?.["standard:connect"]) && Boolean(wallet.features?.["solana:signAndSendTransaction"]);

/** Passively reports announced Solana wallets without requesting accounts or connecting, in the order they announce themselves. */
export function watchSolanaWallets(onChange: (wallets: SolanaWallet[]) => void): () => void {
  const found: SolanaWallet[] = [];
  const api = {
    register: (...wallets: StandardWallet[]) => {
      let added = false;
      for (const wallet of wallets) {
        if (!usable(wallet) || found.some((entry) => entry.name === wallet.name)) continue;
        found.push({ name: wallet.name.slice(0, 40), icon: typeof wallet.icon === "string" && wallet.icon.startsWith("data:image/") ? wallet.icon : null });
        added = true;
      }
      if (added) onChange([...found]);
      return () => {};
    },
  };
  const onRegister = (event: Event) => {
    try { (event as CustomEvent<(api: unknown) => void>).detail(api); } catch { /* a broken wallet extension must not break the card */ }
  };
  window.addEventListener("wallet-standard:register-wallet", onRegister);
  window.dispatchEvent(new CustomEvent("wallet-standard:app-ready", { detail: api }));
  return () => window.removeEventListener("wallet-standard:register-wallet", onRegister);
}
