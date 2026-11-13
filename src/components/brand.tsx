import { GraduationCap } from "lucide-react";

import { cn } from "@/lib/utils";

export function BrandMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 place-items-center rounded-xl bg-gold-gradient text-gold-foreground shadow-gold">
        <GraduationCap className="size-5" />
      </span>
      <span className="leading-tight">
        <span className={cn("block font-display text-base font-semibold", light ? "text-primary-foreground" : "text-primary-deep")}>
          ADSSU Scholarship Match
        </span>
        <span className={cn("block text-[11px] font-medium", light ? "text-primary-foreground/70" : "text-muted-foreground")}>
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
