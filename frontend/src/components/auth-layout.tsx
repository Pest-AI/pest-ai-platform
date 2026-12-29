import Image from "next/image";
import type * as React from "react";

import illustration from "../../public/brand/connexion-illustration.svg";

/**
 * Écrans d'accès (connexion, activation, mot de passe) — épurés le 29/12/2026.
 * Ordinateur : formulaire centré sur fond clair à gauche, illustration PEST AI à droite
 * (parcelles de la Vallée, chacune avec son AgroID) et une phrase.
 * Mobile / tablette : le formulaire seul, avec le logo en tête.
 */
export function AuthLayout({
  children,
  align = "center",
}: {
  children: React.ReactNode;
  align?: "center" | "top";
}) {
  return (
    <main className="min-h-dvh bg-surface lg:grid lg:grid-cols-2">
      {/* ───────── Formulaire ───────── */}
      <section className="flex min-h-dvh flex-col px-6 py-10 sm:px-10">
        <div
          className={`mx-auto flex w-full max-w-[420px] flex-1 flex-col ${
            align === "top" ? "justify-start lg:pt-6" : "justify-center"
          }`}
        >
          <Image
            src="/brand/pest-ai-logo.png"
            alt="PEST AI"
            width={340}
            height={391}
            priority
            className="mx-auto mb-7 h-16 w-auto"
          />
          {children}
        </div>
        <p className="mx-auto mt-10 w-full max-w-[420px] text-center text-[12.5px] text-muted">
          © PEST AI {new Date().getFullYear()} · Accès sur invitation, connexion chiffrée
        </p>
      </section>

      {/* ───────── Illustration (ordinateur) ───────── */}
      <aside className="relative hidden overflow-hidden bg-forest lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:items-center lg:justify-center lg:px-12">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, #ffffff 1.2px, transparent 0)",
            backgroundSize: "26px 26px",
          }}
        />
        <Image
          src={illustration}
          alt="Parcelles de la Vallée du fleuve Sénégal, chacune avec son AgroID"
          priority
          className="relative h-auto w-full max-w-[560px]"
        />
        <p className="font-display relative mt-6 max-w-[520px] text-center text-[28px] leading-[36px] font-bold text-white xl:text-[32px] xl:leading-[40px]">
          Chaque parcelle a son identité, <span className="text-gold">chaque campagne</span> ses données.
        </p>
      </aside>
    </main>
  );
}
