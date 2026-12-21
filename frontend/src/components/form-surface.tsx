"use client";

import type * as React from "react";

import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/utils";

/**
 * Lot 34 : un même formulaire, en fenêtre (ancienne présentation) ou en page entière. En page
 * entière, le titre et la description sont portés par l'en-tête de la page ; le corps n'a plus
 * de hauteur limitée et les boutons restent visibles en bas de l'écran.
 */
export function FormSurface({
  page,
  open,
  onClose,
  title,
  description,
  children,
  className,
}: {
  page: boolean;
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  if (page)
    return (
      <section
        aria-label={title}
        className={cn(
          "mx-auto mt-6 max-w-3xl rounded-2xl border border-line bg-canvas shadow-sm",
          // Corps du formulaire : pleine hauteur ; pied (Annuler / Enregistrer) collé en bas.
          "[&>div:first-child]:max-h-none [&>div:first-child]:overflow-visible [&>div:first-child]:px-6 [&>div:first-child]:py-6 sm:[&>div:first-child]:px-8",
          "[&>div:last-child]:sticky [&>div:last-child]:bottom-0 [&>div:last-child]:rounded-b-2xl [&>div:last-child]:bg-canvas",
          // Même chose quand le formulaire enveloppe le corps et le pied.
          "[&>form>div:first-child]:max-h-none [&>form>div:first-child]:overflow-visible [&>form>div:first-child]:px-6 [&>form>div:first-child]:py-6 sm:[&>form>div:first-child]:px-8",
          "[&>form>div:last-child]:sticky [&>form>div:last-child]:bottom-0 [&>form>div:last-child]:rounded-b-2xl",
        )}
      >
        {children}
      </section>
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      className={className}
    >
      {children}
    </Modal>
  );
}
