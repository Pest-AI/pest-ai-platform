import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";

import { ActivationForm } from "./activation-form";

export const metadata: Metadata = { title: "Activer mon compte" };

/** Code du lien d'invitation, affiché comme sur la console (ABCD-EF12). */
function formatCode(code?: string) {
  const c = (code ?? "").replace(/[^0-9A-Za-z]/g, "").toUpperCase().slice(0, 8);
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : "";
}

export default async function ActivationPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; email?: string; code?: string }>;
}) {
  const { mode, email, code } = await searchParams;
  const byEmail = mode === "email" || Boolean(email);
  // Lot 28B : le lien de l'e-mail d'invitation remplit l'adresse et le code.
  const fromInvitation = byEmail && Boolean(email) && Boolean(code);
  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="text-[28px] leading-9 font-bold sm:text-[32px] sm:leading-10">Activer mon compte</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          {fromInvitation
            ? "Votre invitation est reconnue : choisissez votre mot de passe."
            : byEmail
              ? "Première connexion : saisissez le code provisoire, puis choisissez votre propre mot de passe."
              : "Saisissez le code reçu et choisissez votre mot de passe."}
        </p>
      </div>
      <ActivationForm byEmail={byEmail} email={email ?? ""} code={formatCode(code)} />
      <p className="mt-6 text-center text-[14px] text-muted">
        Déjà activé ?{" "}
        <Link href="/connexion" className="font-semibold text-brand-700 hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthLayout>
  );
}
