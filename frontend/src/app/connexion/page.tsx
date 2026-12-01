import { ChevronRight, Lock, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { PasswordInput } from "@/components/password-input";
import { Alert } from "@/components/ui/alert";
import { PhoneField } from "@/components/phone-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const metadata: Metadata = { title: "Connexion" };

const ERRORS: Record<string, string> = {
  identifiants: "Numéro de téléphone ou mot de passe incorrect.",
  "identifiants-email": "E-mail ou mot de passe incorrect. Première connexion ? Utilisez votre code provisoire.",
  champs: "Renseignez votre numéro et votre mot de passe.",
  tentatives: "Trop de tentatives. Patientez une minute avant de réessayer.",
  serveur: "Le serveur démarre ou ne répond pas. Réessayez dans un instant : vos identifiants ne sont pas en cause.",
  session: "Votre session a expiré. Reconnectez-vous.",
  terrain:
    "Le Web OS est réservé aux administrateurs, gérants, agronomes et gestionnaires de programme. Votre compte s'utilise dans l'application terrain : terrain.pestai.africa.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; deconnecte?: string; active?: string; mode?: string; email?: string }>;
}) {
  const { erreur, deconnecte, active, mode, email } = await searchParams;
  // Agronomes : connexion par e-mail (décision du 01/12/2026) ; tous les autres : téléphone.
  const byEmail = mode === "email";
  const error = erreur ? (ERRORS[erreur] ?? ERRORS.serveur) : null;

  return (
    <AuthLayout>
      <div className="text-center">
        <h1 className="text-[28px] leading-9 font-bold sm:text-[34px] sm:leading-10">Connexion</h1>
        <p className="mt-1.5 text-[15px] text-muted">Accédez à votre espace PEST AI OS</p>
      </div>

      <div className="mt-6 space-y-3 empty:hidden">
        {error ? <Alert>{error}</Alert> : null}
        {deconnecte ? <Alert tone="info">Vous êtes déconnecté.</Alert> : null}
        {active ? <Alert tone="info">Compte activé. Connectez-vous avec votre nouveau mot de passe.</Alert> : null}
      </div>

      <nav aria-label="Identifiant" className="mt-7 grid grid-cols-2 gap-1 rounded-xl bg-subtle p-1 text-[14px] font-semibold">
        <Link href="/connexion" aria-current={byEmail ? undefined : "page"} className={byEmail ? "rounded-lg py-2 text-center text-muted hover:text-ink" : "rounded-lg bg-canvas py-2 text-center shadow-card"}>
          Téléphone
        </Link>
        <Link href="/connexion?mode=email" aria-current={byEmail ? "page" : undefined} className={byEmail ? "rounded-lg bg-canvas py-2 text-center shadow-card" : "rounded-lg py-2 text-center text-muted hover:text-ink"}>
          E-mail (agronomes)
        </Link>
      </nav>

      <form action="/api/session/login" method="post" className="mt-4 space-y-4">
        <div>
          {byEmail ? (
            <>
              <Label htmlFor="email" className="sr-only">
                E-mail
              </Label>
              <Input id="email" name="email" type="email" defaultValue={email} autoComplete="username" placeholder="E-mail" className="h-[52px] rounded-xl border-line-strong" required />
            </>
          ) : (
            <PhoneField id="phone_number" autoComplete="username" large required />
          )}
        </div>
        <div>
          <Label htmlFor="password" className="sr-only">
            Mot de passe
          </Label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="Mot de passe"
            icon={<Lock />}
            className="h-[52px] rounded-xl border-line-strong"
            required
          />
        </div>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl px-1 py-1 text-[14px] font-semibold text-ink select-none">
          <input type="checkbox" name="remember" className="size-5 rounded-md accent-[var(--color-forest)]" />
          Rester connecté sur cet ordinateur
          <span className="font-medium text-muted">(30 jours)</span>
        </label>
        <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[16px]">
          Se connecter
          <ChevronRight aria-hidden />
        </Button>
      </form>

      <div className="my-6 flex items-center gap-4 text-[13px] text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        ou
        <span className="h-px flex-1 bg-line" />
      </div>

      <Link
        href={byEmail ? `/activer?mode=email${email ? `&email=${encodeURIComponent(email)}` : ""}` : "/activer"}
        className="group flex gap-3.5 rounded-xl border-l-4 border-leaf bg-brand-50 px-4 py-4 transition-colors hover:bg-brand-100"
      >
        <Mail className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
        <span>
          <span className="block text-[15px] font-semibold text-ink">
            {byEmail ? "Première connexion avec un code provisoire ?" : "Vous avez reçu un code d'invitation ?"}
          </span>
          <span className="mt-0.5 block text-[13px] leading-5 text-muted">
            {byEmail
              ? "Saisissez le code reçu de PEST AI, puis choisissez votre mot de passe avant d'accéder à votre espace."
              : "Activez votre compte avec le code transmis par votre organisation ou coopérative."}
          </span>
        </span>
      </Link>
    </AuthLayout>
  );
}
