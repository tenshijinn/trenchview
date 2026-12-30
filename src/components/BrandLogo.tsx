import desktopLogo from "@/assets/trenchview-logo-desktop.svg.asset.json";
import mobileLogo from "@/assets/trenchview-logo-mobile.svg.asset.json";

export function BrandLogo({ className = "", imageClassName = "h-7 w-auto object-contain", alt = "TrenchView" }: {
  className?: string;
  imageClassName?: string;
  alt?: string;
}) {
  return (
    <picture className={`block shrink-0 ${className}`}>
      <source media="(max-width: 639px)" srcSet={mobileLogo.url} width={1533} height={462} />
      <img src={desktopLogo.url} alt={alt} width={3096} height={471} className={imageClassName} />
    </picture>
  );
}

/** The logo the chart's background watermark shows at this viewport, with its intrinsic size, for canvas painting. */
export function brandLogoMark() {
  return typeof window !== "undefined" && window.innerWidth < 640
    ? { src: mobileLogo.url, width: 1533, height: 462 }
    : { src: desktopLogo.url, width: 3096, height: 471 };
}
