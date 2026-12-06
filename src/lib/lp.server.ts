import { cgFetch } from "./market-feed.server";
import { feePercent, type LpPool } from "./lp";

type RawPool = {
  attributes?: {
    address?: string;
    name?: string;
    pool_name?: string;
    pool_fee_percentage?: string | number | null;
    reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null };
    price_change_percentage?: { h24?: string | null };
  };
  relationships?: {
    base_token?: { data?: { id?: string } };
    network?: { data?: { id?: string } };
    dex?: { data?: { id?: string } };
  };
  id?: string;
};
type Included = { id?: string; type?: string; attributes?: { name?: string; image_url?: string | null } };
type PoolList = { data?: RawPool[]; included?: Included[] };

const INCLUDE = "include=base_token,quote_token,dex";
const num = (v: unknown) => {
  const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

function mapPool(p: RawPool, included: Included[]): LpPool | null {
  const a = p.attributes;
  const address = a?.address;
  // The list endpoints omit the network relationship; the pool id is `<network>_<address>`.
  const network = p.relationships?.network?.data?.id ?? (address && p.id?.endsWith("_" + address) ? p.id.slice(0, -address.length - 1) : undefined);
  if (!a || !address || !network) return null;
  const find = (id: string | undefined, type: string) => included.find((i) => i.type === type && i.id === id);
  const image = find(p.relationships?.base_token?.data?.id, "token")?.attributes?.image_url ?? "";
  const dexId = p.relationships?.dex?.data?.id;
  const full = a.name ?? a.pool_name ?? "";
  return {
    id: `${network}:${address}`,
    network,
    address,
    // List endpoints append the fee tier to the name; it is shown separately.
    name: (a.pool_name ?? full).replace(/\s+\d+(?:\.\d+)?%\s*$/, ""),
    dex: find(dexId, "dex")?.attributes?.name ?? dexId ?? "",
    image: image.startsWith("https://") ? image : "",
    tvl: num(a.reserve_in_usd),
    volume24h: num(a.volume_usd?.h24),
    feePct: feePercent(a.pool_fee_percentage, full),
    chg24h: num(a.price_change_percentage?.h24),
  };
}

const mapList = (json: PoolList) =>
  (json.data ?? []).map((p) => mapPool(p, json.included ?? [])).filter((p): p is LpPool => p !== null);

/** Pools in the provider's trending order, across every network. */
export async function trendingPools(): Promise<LpPool[]> {
  const pages = await Promise.all(
    [1, 2, 3].map((page) =>
      cgFetch<PoolList>(`/onchain/networks/trending_pools?${INCLUDE}&page=${page}`, 5 * 60_000).catch(() => ({}) as PoolList),
    ),
  );
  const seen = new Set<string>();
  return pages.flatMap(mapList).filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
}

export async function searchPools(q: string): Promise<LpPool[]> {
  return mapList(await cgFetch<PoolList>(`/onchain/search/pools?query=${encodeURIComponent(q)}&${INCLUDE}&page=1`, 5 * 60_000));
}

export async function poolInfo(network: string, address: string): Promise<LpPool | null> {
  const json = await cgFetch<{ data?: RawPool; included?: Included[] }>(
    `/onchain/networks/${network}/pools/${encodeURIComponent(address)}?${INCLUDE}`,
    5 * 60_000,
  );
  if (!json.data) return null;
  return mapPool({ ...json.data, relationships: { ...json.data.relationships, network: { data: { id: network } } } }, json.included ?? []);
}

/** Genuine pool candles; `usd` prices the base token in dollars, `token` in the pool's quote token. */
export async function poolOhlcv(
  network: string,
  address: string,
  unit: "minute" | "hour" | "day",
  aggregate: number,
  currency: "usd" | "token",
  limit: number,
): Promise<number[][]> {
  const json = await cgFetch<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `/onchain/networks/${network}/pools/${encodeURIComponent(address)}/ohlcv/${unit}?aggregate=${aggregate}&limit=${limit}&currency=${currency}`,
    unit === "minute" ? 60_000 : 5 * 60_000,
  );
  return json.data?.attributes?.ohlcv_list ?? [];
}
