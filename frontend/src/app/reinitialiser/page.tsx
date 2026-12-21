import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { Alert } from "@/components/ui/alert";

import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

/** Lot 28C : page ouverte depuis l'e-mail « mot de passe oublié » (lien valable 1 heure). */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ uid?: string; token?: string }> }) {
  const { uid, token } = await searchParams;
  const complete = Boolean(uid && token);
  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="text-[28px] leading-9 font-bold sm:text-[32px] sm:leading-10">Nouveau mot de passe</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Choisissez votre nouveau mot de passe. Vos sessions ouvertes sur d&apos;autres appareils seront fermées.
        </p>
      </div>
      {complete ? (
        <ResetForm uid={uid ?? ""} token={token ?? ""} />
      ) : (
        <div className="mt-7">
          <Alert>
            Ce lien est incomplet. Ouvrez le bouton de l&apos;e-mail reçu, ou{" "}
            <Link href="/mot-de-passe-oublie?mode=email" className="font-semibold underline">
              demandez un nouveau lien
            </Link>
            .
          </Alert>
        </div>
      )}
      <p className="mt-6 text-center text-[14px] text-muted">
        <Link href="/connexion?mode=email" className="font-semibold text-brand-700 hover:underline">
          Retour à la connexion
        </Link>
      </p>
    </AuthLayout>
  );
}
