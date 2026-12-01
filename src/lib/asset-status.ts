/** Only explicit provider metadata proves delisting; missing feeds do not. */
export function delistedAssetIds(ids: readonly string[], catalog: readonly { id: string; delisted?: boolean }[]): string[] {
  const confirmed = new Set(catalog.filter(asset => asset.delisted === true).map(asset => asset.id));
  return [...new Set(ids)].filter(id => confirmed.has(id));
}
