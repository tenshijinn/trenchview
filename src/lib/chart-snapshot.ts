/** Called only from a browser event handler; includes canvas and HTML post overlays. */
export async function captureChart(node: HTMLElement): Promise<string> {
  const { toPng } = await import("html-to-image");
  await document.fonts.ready;
  const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue("--card");
  return toPng(node, { pixelRatio: 2, cacheBust: false, backgroundColor, filter: element => !(element instanceof HTMLElement && element.dataset['snapshotExclude'] === "true") });
}

export async function copyChartImage(dataUrl: string) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("Image copying isn't available in this browser. Download the PNG instead.");
  const blob = await (await fetch(dataUrl)).blob();
  await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
}
export function downloadChartImage(dataUrl: string, name: string) {
  const a = document.createElement("a");
  a.href = dataUrl; a.download = name; a.click();
}