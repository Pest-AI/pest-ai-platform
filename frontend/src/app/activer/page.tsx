import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";

import { ActivationForm } from "./activation-form";

export const metadata: Metadata = { title: "Activer mon compte" };

export default async function ActivationPage({ searchParams }: { searchParams: Promise<{ mode?: string; email?: string }> }) {
  const { mode, email } = await searchParams;
  const byEmail = mode === "email" || Boolean(email);
  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="text-[28px] leading-9 font-bold sm:text-[32px] sm:leading-10">Activer mon compte</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {byEmail ? "Première connexion : saisissez le code provisoire, puis choisissez votre propre mot de passe." : "Saisissez le code reçu et choisissez votre mot de passe."}
        </p>
      </div>
      <ActivationForm byEmail={byEmail} email={email ?? ""} />
      <p className="mt-6 text-center text-[14px] text-muted">
        Déjà activé ?{" "}
        <Link href="/connexion" className="font-semibold text-brand-700 hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthLayout>
  );
}
