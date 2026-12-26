/** Exact mint addresses only: symbols are not asset identifiers. */
const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isSolanaAddress = (value: string) => MINT.test(value);

export function solanaMint(metadata: { id: string; platforms?: Record<string, string | null> | undefined }, id: string): string | null {
  if (metadata.id !== id || id.startsWith("hl:")) return null;
  if (id === "solana") return "So11111111111111111111111111111111111111112";
  const mint = metadata.platforms?.["solana"];
  return mint && isSolanaAddress(mint) ? mint : null;
}

export const isSwapAmount = (amount: string) => /^\d+(\.\d+)?$/.test(amount) && Number.isFinite(Number(amount)) && Number(amount) > 0;

export const SWAP_ACTION_PATH = "/api/public/actions/swap";
const PUBLIC_SITE = "https://trenchview.app";

/** Blink clients fetch the Action from the internet, so local and editor-preview hosts fall back to the public site. */
export function actionOrigin(requestUrl: string): string {
  try {
    const url = new URL(requestUrl);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname.startsWith("id-preview--") || url.hostname.endsWith(".lovableproject.com");
    return local ? PUBLIC_SITE : `https://${url.host}`;
  } catch {
    return PUBLIC_SITE;
  }
}

/** TrenchView's own Solana Action for one exact ordered mint pair. */
export function swapActionUrl(origin: string, inputMint: string, outputMint: string, amount?: string): string {
  if (!isSolanaAddress(inputMint) || !isSolanaAddress(outputMint)) throw new Error("Both assets need Solana token addresses.");
  if (inputMint === outputMint) throw new Error("Choose two different Solana assets.");
  const url = new URL(`${SWAP_ACTION_PATH}/${inputMint}/${outputMint}`, origin);
  if (url.protocol !== "https:") throw new Error("The Blink must use a public HTTPS URL.");
  if (amount !== undefined) {
    if (!isSwapAmount(amount)) throw new Error("Enter a positive amount to pay.");
    url.searchParams.set("amount", amount);
  }
  return url.toString();
}

export function blinkUrl(actionUrl: string): string {
  const url = new URL("https://spool-action.vercel.app/");
  url.searchParams.set("action", `solana-action:${actionUrl}`);
  return url.toString();
}

/** Decimal token amount to the integer base units Jupiter expects; extra decimals are cut, never rounded up. */
export function toBaseUnits(amount: string, decimals: number): string | null {
  if (!isSwapAmount(amount) || !Number.isInteger(decimals) || decimals < 0 || decimals > 18) return null;
  const [whole = "0", fraction = ""] = amount.split(".");
  const units = BigInt(whole + fraction.slice(0, decimals).padEnd(decimals, "0"));
  return units > 0n ? units.toString() : null;
}

export function fromBaseUnits(units: string, decimals: number): string {
  const padded = units.padStart(decimals + 1, "0");
  const whole = padded.slice(0, padded.length - decimals);
  const fraction = decimals ? padded.slice(-decimals).replace(/0+$/, "") : "";
  return fraction ? `${whole}.${fraction.slice(0, 6)}` : whole;
}

export type SwapActionToken = { symbol: string; icon: string | null };

/** Solana Actions GET payload: a fixed-amount button when the card supplied one, plus a free amount field. */
export function swapActionMetadata(opts: { path: string; fallbackIcon: string; input: SwapActionToken; output: SwapActionToken; amount?: string | undefined; estimate?: string | undefined }) {
  const { input, output, amount, path } = opts;
  const custom = {
    type: "transaction" as const,
    label: "Swap",
    href: `${path}?amount={amount}`,
    parameters: [{ name: "amount", label: `Amount of ${input.symbol} to pay`, required: true, type: "number" as const }],
  };
  const preset = amount && isSwapAmount(amount)
    ? [{ type: "transaction" as const, label: `Swap ${amount} ${input.symbol}`, href: `${path}?amount=${encodeURIComponent(amount)}` }]
    : [];
  return {
    type: "action" as const,
    icon: output.icon ?? opts.fallbackIcon,
    title: `Swap ${input.symbol} for ${output.symbol}`,
    description: `${preset.length && opts.estimate ? `${amount} ${input.symbol} ≈ ${opts.estimate} ${output.symbol} right now. ` : ""}Best route by Jupiter, opened from the ${input.symbol}/${output.symbol} chart on TrenchView. Check the amounts in your wallet before you approve.`,
    label: "Swap",
    links: { actions: [...preset, custom] },
  };
}
