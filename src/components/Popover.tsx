import { useEffect, useRef, type ReactNode } from "react";

export function Popover({
  open,
  onClose,
  children,
  align = "left",
  placement = "top",
  className = "",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  align?: "left" | "right";
  placement?: "top" | "bottom";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      className={`absolute z-50 flex max-h-[min(420px,calc(100dvh-90px))] w-80 flex-col overflow-hidden rounded-xl border-2 border-border bg-popover shadow-panel ${
        placement === "top"
          ? "bottom-[calc(100%+8px)]"
          : "top-[calc(100%+8px)]"
      } ${
        align === "right" ? "right-0" : "left-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}
