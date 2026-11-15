import emblemUrl from "@/assets/logo-emblem.png";

import { cn } from "@/lib/utils";

export function BrandMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <img
        src={emblemUrl}
        alt=""
        width={40}
        height={40}
        className="size-10 shrink-0 object-contain"
      />
      <span className="leading-tight">
        <span
          className={cn(
            "block font-display text-base font-semibold",
            light ? "text-primary-foreground" : "text-primary-deep",
          )}
        >
          ADSSU Scholarship Match
        </span>
        <span
          className={cn(
            "block text-[11px] font-medium",
            light ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          Agusan del Sur State University
        </span>
      </span>
    </span>
  );
}

export function PrototypeNote({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs text-muted-foreground", className)}>
      Prototype for academic purposes. Scholarship data is sample data.
    </p>
  );
}
