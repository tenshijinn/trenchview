// Status-only evidence for this legacy save; never remap its price feed or saved ID.
const legacyDelistingEvidence: Readonly<Record<string, readonly string[]>> = {
  "usbond-derivatives": ["hl:perp:km:USBOND", "hl:perp:mkts:USBOND"],
};

export function needsHyperliquidStatus(id: string): boolean {
  return id.startsWith("hl:") || Object.hasOwn(legacyDelistingEvidence, id);
}

/** Only explicit provider metadata proves delisting; missing feeds do not. */
export function delistedAssetIds(ids: readonly string[], catalog: readonly { id: string; delisted?: boolean }[]): string[] {
  const confirmed = new Set(catalog.filter(asset => asset.delisted === true).map(asset => asset.id));
  return [...new Set(ids)].filter(id => {
    if (confirmed.has(id)) return true;
    const evidence = legacyDelistingEvidence[id];
    return evidence !== undefined && evidence.every(instrumentId => confirmed.has(instrumentId));
  });
}
