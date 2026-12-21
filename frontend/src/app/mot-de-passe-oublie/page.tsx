import { Building2, LifeBuoy, Sprout } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { SUPPORT_EMAIL } from "@/lib/config";

import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Mot de passe oublié" };

/**
 * Lot 28C : mot de passe oublié.
 * - Connexion par e-mail (agronomes, ONG) : lien par e-mail, valable 1 heure.
 * - Connexion par téléphone (coopératives, agents) : l'administrateur de l'organisation ou
 *   PEST AI réinitialise l'accès et donne un nouveau code d'activation.
 */
export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ mode?: string; email?: string }> }) {
  const { mode, email } = await searchParams;
  const byEmail = mode === "email" || Boolean(email);
  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="text-[28px] leading-9 font-bold sm:text-[32px] sm:leading-10">Mot de passe oublié</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {byEmail ? "Recevez un lien pour choisir un nouveau mot de passe." : "Votre organisation peut vous redonner l'accès en quelques minutes."}
        </p>
      </div>

      <nav aria-label="Identifiant" className="mt-7 grid grid-cols-2 items-center gap-1.5 rounded-2xl bg-subtle p-1.5 text-[14px] leading-tight font-semibold sm:text-[16px]">
        {[
          { href: "/mot-de-passe-oublie", label: "Téléphone", current: !byEmail },
          { href: "/mot-de-passe-oublie?mode=email", label: "E-mail (agronomes, ONG)", current: byEmail },
        ].map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.current ? "page" : undefined}
            className={`rounded-xl px-2 py-2.5 text-center transition-all sm:py-3 ${
              tab.current ? "bg-canvas text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {byEmail ? (
        <ForgotForm email={email ?? ""} />
      ) : (
        <ul className="mt-7 space-y-3">
          <li className="flex gap-3.5 rounded-xl bg-brand-50 px-4 py-4">
            <Building2 className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
            <span className="text-[14px] leading-5 sm:text-[15px]">
              <span className="block font-semibold text-ink">Gérant, agent ou membre d&apos;une coopérative</span>
              <span className="mt-1 block text-muted">
                Demandez à l&apos;administrateur de votre organisation de réinitialiser votre accès (page Équipe). Il vous donne un nouveau code
                d&apos;activation : vous choisissez alors un nouveau mot de passe.
              </span>
            </span>
          </li>
          <li className="flex gap-3.5 rounded-xl bg-brand-50 px-4 py-4">
            <Sprout className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
            <span className="text-[14px] leading-5 sm:text-[15px]">
              <span className="block font-semibold text-ink">Producteur</span>
              <span className="mt-1 block text-muted">Demandez à votre agent terrain ou à votre coopérative : ils peuvent vous donner un nouveau code.</span>
            </span>
          </li>
          <li className="pt-1">
            <Link href="/activer" className="block text-center text-[14px] font-semibold text-brand-700 hover:underline">
              J&apos;ai reçu un nouveau code : activer mon compte
            </Link>
          </li>
        </ul>
      )}

      <p className="mt-6 flex items-start justify-center gap-2 text-center text-[13px] leading-5 text-muted sm:text-[14px]">
        <LifeBuoy className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          Toujours bloqué ? Écrivez à{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand-700 hover:underline">
            {SUPPORT_EMAIL}
          </a>
        </span>
      </p>
      <p className="mt-3 text-center text-[14px] text-muted">
        <Link href={byEmail ? "/connexion?mode=email" : "/connexion"} className="font-semibold text-brand-700 hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </AuthLayout>
  );
}
