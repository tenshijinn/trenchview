import desktopLogo from "@/assets/trenchview-final-logo.png.asset.json";
import mobileLogo from "@/assets/trenchview-final-logo-mobile.png.asset.json";

export function BrandLogo({ className = "", imageClassName = "h-7 w-auto object-contain", alt = "TrenchView" }: {
  className?: string;
  imageClassName?: string;
  alt?: string;
}) {
  return (
    <picture className={`block shrink-0 ${className}`}>
      <source media="(max-width: 639px)" srcSet={mobileLogo.url} width={1504} height={461} />
      <img src={desktopLogo.url} alt={alt} width={3569} height={461} className={imageClassName} />
    </picture>
  );
}