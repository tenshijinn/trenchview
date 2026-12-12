export type FoldControl = {
  /** Removes listeners and timers; call when the section unmounts. */
  stop(): void;
  /** Pauses or resumes the typed pair and the wandering percentage. */
  setPlaying(next: boolean): void;
};

export function startFold(root: HTMLElement, startPlaying: boolean): FoldControl;
