"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong px-4 text-[14px] font-bold hover:bg-surface print:hidden">
      <Printer className="size-4" aria-hidden /> Imprimer ou PDF
    </button>
  );
}
