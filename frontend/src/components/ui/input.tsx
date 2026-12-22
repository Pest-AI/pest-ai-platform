import type * as React from "react";

import { cn } from "@/lib/utils";

const FIELD =
  "flex h-[52px] w-full items-center rounded-2xl border border-ink/40 bg-canvas text-[16px] text-ink transition-colors sm:text-[18px] " +
  "hover:border-brand-300 " +
  "focus-within:border-brand-500 focus-within:ring-1 focus-within:ring-brand-200 focus-within:outline-none " +
  "focus:border-brand-500 focus:ring-1 focus:ring-brand-200 focus:outline-none";

/** Pages de connexion et d'activation : champs plus grands et plus lisibles (même style que PhoneField `large`). */
const FIELD_AUTH =
  "flex h-[52px] w-full items-center rounded-xl border border-ink/40 bg-canvas text-[16px] text-ink transition-colors sm:text-[18px] " +
  "hover:border-brand-600 focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-200";

/** Champ de saisie, avec un préfixe et un élément de fin facultatifs (indicatif, bouton…). */
export function Input({
  className,
  prefix,
  icon,
  end,
  variant = "default",
  ...props
}: Omit<React.ComponentProps<"input">, "prefix"> & {
  prefix?: React.ReactNode;
  icon?: React.ReactNode;
  end?: React.ReactNode;
  /** `auth` : pages de connexion et d'activation. */
  variant?: "default" | "auth";
}) {
  return (
    <div className={cn(variant === "auth" ? FIELD_AUTH : FIELD, className)}>
      {icon ? (
        <span className="flex h-full items-center pl-3.5 text-muted [&_svg]:size-[18px]" aria-hidden>
          {icon}
        </span>
      ) : null}
      {prefix ? (
        <span className="flex h-full items-center gap-1.5 rounded-l-lg border-r border-line bg-surface px-3 text-[14px] font-medium text-ink">
          {prefix}
        </span>
      ) : null}
      <input
        className="h-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-muted"
        {...props}
      />
      {end}
    </div>
  );
}
