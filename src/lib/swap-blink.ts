/** Exact mint addresses only: symbols are not asset identifiers. */
export function solanaMint(metadata: { id: string; platforms?: Record<string, string | null> | undefined }, id: string): string | null {
  if (metadata.id !== id || id.startsWith("hl:")) return null;
  if (id === "solana") return "So11111111111111111111111111111111111111112";
  const mint = metadata.platforms?.["solana"];
  return mint && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint) ? mint : null;
}

/** Provider template must explicitly accept exact input/output mints. */
export function swapActionUrl(template: string, inputMint: string, outputMint: string, amount?: string): string {
  if (!template.includes("{inputMint}") || !template.includes("{outputMint}")) throw new Error("The Blink provider must support exact token addresses.");
  if (inputMint === outputMint) throw new Error("Choose two different Solana assets.");
  const url = new URL(template.replaceAll("{inputMint}", encodeURIComponent(inputMint)).replaceAll("{outputMint}", encodeURIComponent(outputMint)));
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("The Blink provider must use a public HTTPS URL.");
  if (amount !== undefined) {
    if (!/^\d+(\.\d+)?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) <= 0) throw new Error("Enter a positive amount to pay.");
    url.searchParams.set("amount", amount);
  }
  return url.toString();
}

export function blinkUrl(actionUrl: string): string {
  const url = new URL("https://dial.to/");
  url.searchParams.set("action", `solana-action:${actionUrl}`);
  return url.toString();
}