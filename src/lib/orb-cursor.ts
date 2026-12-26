import type { CursorSprite } from "thinking-orbs";

// A tiny inline macOS-style pointer keeps gravity self-contained: no image request or asset host.
const pointer = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="24" viewBox="0 0 20 24"><path d="M2.2 1.6v18.1l4.8-4.5 3.1 7.1 3.3-1.5-3.1-6.8h6.5z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

export const macArrow: CursorSprite = {
  src: `data:image/svg+xml,${encodeURIComponent(pointer)}`,
  width: 20,
  height: 24,
  hotX: 2,
  hotY: 2,
};
