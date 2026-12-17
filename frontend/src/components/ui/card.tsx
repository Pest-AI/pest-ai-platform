import type * as React from "react";

import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-2xl bg-canvas shadow-card", className)} {...props} />;
}

/** Libellé de section en petites capitales (style du Design System). */
export function SectionLabel({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn("font-display text-[16px] font-bold text-ink", className)}
      {...props}
    />
  );
}
