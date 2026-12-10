/** Tracked Solana wallets ("held by") and coin news markers for Tyranno Trenches. Client-safe. */

export type TrackedWallet = { address: string; label: string; custom: boolean };

/**
 * Widely followed Solana wallets, as attributed by public wallet trackers
 * (KOL Explorer, Solana Tracker, RayBot's public list). Attribution is the
 * trackers', not confirmed by the wallet owners.
 */
export const DEFAULT_WALLETS: readonly TrackedWallet[] = [
  { label: "Ansem", address: "AVAZvHLR2PcWpDf8BXY4rVxNHYRBytycHkcB5z5QNXYm" },
  { label: "Cupsey", address: "suqh5sHtr8HyJ7q8scBimULPkPpA557prMG47xCHQfK" },
  { label: "Cented", address: "CyaE1VxvBrahnPWkqm5VsdCvyS2QmNht2UFrKJHga54o" },
  { label: "Gake", address: "DNfuF1L62WWyW3pNakVkyGGFzVVhj4Yr52jSmdTyeBHm" },
  { label: "Theo", address: "Bi4rd5FH5bYEN8scZ7wevxNZyNmKHdaBcvewdPFxYdLt" },
  { label: "Jijo", address: "4BdKaxN8G6ka4GYtQQWk4G4dZRUTX2vQH9GcXdBREFUk" },
  { label: "Clukz", address: "G6fUXjMKPJzCY1rveAE6Qm7wy5U3vZgKDJmN1VPAdiZC" },
  { label: "Limfork", address: "BQVz7fQ1WsQmSTMY3umdPEPPTm1sdcBcX9sP7o6kPRmB" },
  { label: "Lynk", address: "CkPFGv2Wv1vwdWjtXioEgb8jhZQfs3eVZez3QCetu7xD" },
  { label: "Daumen", address: "8MaVa9kdt3NW4Q5HyNAm1X5LbR8PQRVDc1W8NMVK88D5" },
].map((w) => ({ ...w, custom: false }));

export const CUSTOM_WALLET_LIMIT = 15;
/** Holdings worth less than this are treated as dust and not counted as "held". */
export const MIN_HOLDING_USD = 1;

export type SavedWallet = { address: string; label: string; hidden: boolean };

/** Built-in wallets first (minus the ones the user hid), then the user's own; a saved label renames a built-in. */
export function effectiveWallets(saved: readonly SavedWallet[]): TrackedWallet[] {
  const byAddress = new Map(saved.map((s) => [s.address, s]));
  const defaults = DEFAULT_WALLETS.flatMap((w) => {
    const s = byAddress.get(w.address);
    return s?.hidden ? [] : [{ ...w, label: s?.label ?? w.label }];
  });
  const builtIn = new Set(DEFAULT_WALLETS.map((w) => w.address));
  const custom = saved.filter((s) => !s.hidden && !builtIn.has(s.address)).map((s) => ({ address: s.address, label: s.label, custom: true }));
  return [...defaults, ...custom];
}

export type WalletBalance = {
  /** Token mint address; native SOL has none. */
  mint: string | null;
  coinId: string | null;
  symbol: string;
  balance: number | null;
  valueUsd: number | null;
};

export type Holding = { address: string; label: string; balance: number | null; valueUsd: number };

/** Exact asset identity for matching: the CoinGecko ID and, when listed on Solana, its mint. Never the ticker. */
export type TokenIdentity = { id: string; mint: string | null };

export function holdingOf(token: TokenIdentity, balances: readonly WalletBalance[]): { balance: number | null; valueUsd: number } | null {
  let balance: number | null = null, valueUsd = 0, found = false;
  for (const b of balances) {
    if (!(b.coinId === token.id || (token.mint !== null && b.mint === token.mint))) continue;
    found = true;
    valueUsd += b.valueUsd ?? 0;
    if (b.balance !== null) balance = (balance ?? 0) + b.balance;
  }
  return found && valueUsd >= MIN_HOLDING_USD ? { balance, valueUsd } : null;
}

/** "kPEPE held by Ansem +4 more" */
export function heldByText(symbol: string, holders: readonly { label: string }[]): string | null {
  const first = holders[0];
  if (!first) return null;
  return `${symbol} held by ${first.label}${holders.length > 1 ? ` +${holders.length - 1} more` : ""}`;
}

export type NewsItem = { title: string; url: string; source: string; postedAt: string; coins: string[] };

/** Groups articles under the candle that was open when each was published; articles outside the loaded candles are dropped. */
export function newsByCandle(candleTimes: readonly number[], bucket: number, news: readonly NewsItem[]): { time: number; items: NewsItem[] }[] {
  const groups = new Map<number, NewsItem[]>();
  const lastTime = candleTimes.at(-1);
  if (lastTime === undefined) return [];
  for (const item of news) {
    const ts = Date.parse(item.postedAt) / 1000;
    if (!Number.isFinite(ts)) continue;
    let lo = 0, hi = candleTimes.length - 1, at = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (candleTimes[mid]! <= ts) { at = mid; lo = mid + 1; } else hi = mid - 1;
    }
    const time = at >= 0 ? candleTimes[at] : undefined;
    if (time === undefined) continue;
    // Weekly and monthly candles span more than one bucket, so only the last candle needs an upper bound.
    if (time === lastTime && ts > lastTime + Math.max(bucket, 31 * 86400)) continue;
    const list = groups.get(time) ?? [];
    list.push(item);
    groups.set(time, list);
  }
  return [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([time, items]) => ({ time, items: items.sort((a, b) => b.postedAt.localeCompare(a.postedAt)) }));
}

export const shortAddress = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;

export function compactUsd(value: number): string {
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(value >= 100 ? 0 : 2)}`;
}

export function compactAmount(value: number): string {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value.toLocaleString("en-US", { maximumFractionDigits: value >= 1 ? 2 : 6 });
}
