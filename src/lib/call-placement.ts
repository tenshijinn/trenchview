/** Put expanded posts on the opposite half of the price pane from their candle. */
export function placeChartCall(x: number, highY: number, lowY: number, width: number, height: number) {
  const cardWidth = Math.max(1, Math.min(240, width - 8));
  const cardHeight = Math.max(1, Math.min(200, height - 8));
  const below = (highY + lowY) / 2 < height / 2;
  const left = Math.max(4, Math.min(width - cardWidth - 4, x - cardWidth / 2));
  const desiredTop = below
    ? Math.max(height / 2 + 12, lowY + 48)
    : Math.min(height / 2 - cardHeight - 12, highY - cardHeight - 48);
  const top = Math.max(4, Math.min(height - cardHeight - 4, desiredTop));
  const anchorY = below ? lowY : highY;
  return {
    left, top, cardWidth, cardHeight, below, anchorY,
    connectorX: Math.max(left + 12, Math.min(left + cardWidth - 12, x)),
    connectorY: below ? top : top + cardHeight,
    badgeLeft: Math.max(2, Math.min(width - 86, x - 35)),
    badgeTop: Math.max(4, Math.min(height - 32, below ? lowY + 10 : highY - 38)),
  };
}