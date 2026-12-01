/** Only explicit provider metadata proves delisting; missing feeds do not. */
export function delistedAssetIds(ids: readonly string[], catalog: readonly { id: string; delisted?: boolean }[]): string[] {
  const confirmed = new Set(catalog.filter(asset => asset.delisted === true).map(asset => asset.id));
  return [...new Set(ids)].filter(id => confirmed.has(id));
}

/** Missing legacy catalog entries are unavailable, not confirmed delistings. */
export function unavailableAssetIds(ids: readonly string[], catalogIds: readonly string[] | null): string[] {
  if (catalogIds === null) return [];
  const known = new Set(catalogIds);
  return [...new Set(ids)].filter(id => !id.startsWith("hl:") && !known.has(id));
}