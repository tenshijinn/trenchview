/**
 * Browser-only Solana wallet detection and signing through the Wallet Standard events,
 * so no wallet SDK is bundled. Call these from effects or event handlers only.
 */
const MAINNET = "solana:mainnet";

type Account = { address: string; chains: readonly string[] };
type StandardWallet = { name: string; icon: string; chains: readonly string[]; features: Record<string, unknown> };
type ConnectFeature = { connect: (input?: { silent?: boolean }) => Promise<{ accounts: readonly Account[] }> };
type SendFeature = { signAndSendTransaction: (input: { account: Account; transaction: Uint8Array; chain: string }) => Promise<readonly { signature: Uint8Array }[]> };

export type SolanaWallet = { name: string; icon: string | null; raw: StandardWallet };

const usable = (wallet: StandardWallet) =>
  typeof wallet?.name === "string" && Array.isArray(wallet.chains) && wallet.chains.some((chain) => String(chain).startsWith("solana:"))
  && Boolean(wallet.features?.["standard:connect"]) && Boolean(wallet.features?.["solana:signAndSendTransaction"]);

/** Reports every installed Solana wallet that can sign and send, in the order they announce themselves. */
export function watchSolanaWallets(onChange: (wallets: SolanaWallet[]) => void): () => void {
  const found: SolanaWallet[] = [];
  const api = {
    register: (...wallets: StandardWallet[]) => {
      let added = false;
      for (const wallet of wallets) {
        if (!usable(wallet) || found.some((entry) => entry.name === wallet.name)) continue;
        found.push({ name: wallet.name.slice(0, 40), icon: typeof wallet.icon === "string" && wallet.icon.startsWith("data:image/") ? wallet.icon : null, raw: wallet });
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

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes: Uint8Array): string {
  let value = 0n;
  for (const byte of bytes) value = value * 256n + BigInt(byte);
  let out = "";
  while (value > 0n) { out = ALPHABET[Number(value % 58n)] + out; value /= 58n; }
  for (const byte of bytes) { if (byte !== 0) break; out = "1" + out; }
  return out;
}

export class SwapCancelled extends Error {}

/**
 * Connects the wallet, asks TrenchView's Solana Action for the unsigned swap transaction and has the
 * wallet sign and send it. Keys never leave the wallet. Returns the transaction signature.
 */
export async function swapWithWallet(wallet: SolanaWallet, actionPath: string): Promise<string> {
  const connect = wallet.raw.features["standard:connect"] as ConnectFeature;
  const send = wallet.raw.features["solana:signAndSendTransaction"] as SendFeature;
  const rejected = (error: unknown) => /reject|denied|cancel|declin/i.test(error instanceof Error ? error.message : String(error));
  let account: Account | undefined;
  try {
    const { accounts } = await connect.connect();
    account = accounts.find((entry) => entry.chains.includes(MAINNET)) ?? accounts[0];
  } catch (error) {
    throw rejected(error) ? new SwapCancelled() : new Error(`Couldn't connect ${wallet.name}.`);
  }
  if (!account) throw new Error(`${wallet.name} has no Solana account to swap from.`);
  const response = await fetch(actionPath, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: account.address }) });
  const body = (await response.json().catch(() => null)) as { transaction?: unknown; message?: unknown } | null;
  if (!response.ok || typeof body?.transaction !== "string") throw new Error(typeof body?.message === "string" ? body.message : "Couldn't build this swap. Please try again.");
  const transaction = Uint8Array.from(atob(body.transaction), (char) => char.charCodeAt(0));
  try {
    const [result] = await send.signAndSendTransaction({ account, transaction, chain: MAINNET });
    if (!result) throw new Error("no signature");
    return base58(result.signature);
  } catch (error) {
    throw rejected(error) ? new SwapCancelled() : new Error(`${wallet.name} couldn't send the swap. Check your balance and try again.`);
  }
}
