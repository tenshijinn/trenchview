import tyrannoArt from "@/assets/trenchview-tyranno-laser-eyes.svg.asset.json";

/** Centre of each eye star in the artwork, as a share of its width and height. */
const EYES = [{ side: "left", x: 27.6, y: 44.2 }, { side: "right", x: 67.7, y: 44.2 }] as const;

/**
 * Tyranno Trenches chart background. `burst` counts the times the visitor switched the mode on in this
 * visit: each new count replays the laser burst from the eyes, while a restored mode (0) stays still.
 */
export function TyranoWatermark({ burst }: { burst: number }) {
  return <div key={burst} className="relative w-[min(62%,420px)] max-w-[calc(100%-48px)]">
    <img data-testid="tyranno-watermark" src={tyrannoArt.url} alt="" width={1431} height={573} className={`h-auto w-full object-contain opacity-33 grayscale ${burst ? "tv-tyranno-in" : ""}`} />
    {burst ? <span data-testid="tyranno-lasers" data-snapshot-exclude="true" className="tv-lasers">
      {EYES.map((eye) => <span key={eye.side} className={`tv-laser-eye is-${eye.side}`} style={{ left: `${eye.x}%`, top: `${eye.y}%` }}>
        <i className="tv-laser-glow" /><i className="tv-laser-streak" /><i className="tv-laser-beam" /><i className="tv-laser-star" />
      </span>)}
    </span> : null}
  </div>;
}
