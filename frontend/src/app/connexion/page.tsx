import { ChevronRight, Lock } from "lucide-react";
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
  etape: "L'étape de vérification a expiré (5 minutes). Reconnectez-vous.",
  terrain:
    "Le Web OS est réservé aux administrateurs, gérants, agronomes et gestionnaires de programme. Votre compte s'utilise dans l'application terrain : terrain.pestai.africa.",
};

const LABEL = "text-[15px] leading-[22px] font-semibold text-ink";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; deconnecte?: string; active?: string; reinitialise?: string; mode?: string; email?: string}>;
}) {
  const { erreur, deconnecte, active, reinitialise, mode, email} = await searchParams;
  const byEmail = mode === "email" || erreur === "identifiants-email";
  const error = erreur
    ? erreur === "champs" && byEmail
    ? "Renseignez votre adresse e-mail et votre mot de passe."
    : (ERRORS[erreur] ?? ERRORS.serveur) : null;

  return (
    <AuthLayout>
      <h1 className="text-center text-[26px] leading-8 font-bold tracking-tight sm:text-[30px] sm:leading-9">Bienvenue sur PEST AI OS</h1>
      <p className="mt-2 text-center text-[15px] leading-[22px] text-muted">Connectez-vous à votre espace</p>

      <div className="mt-6 space-y-3 empty:hidden">
        {error ? <Alert>{error}</Alert> : null}
        {deconnecte ? <Alert tone="info">Vous êtes déconnecté.</Alert> : null}
        {active ? <Alert tone="info">Compte activé. Connectez-vous avec votre nouveau mot de passe.</Alert> : null}
        {reinitialise ? <Alert tone="info">Mot de passe changé. Connectez-vous avec le nouveau.</Alert> : null}
      </div>

      <nav
        aria-label="Identifiant"
        className="mt-7 grid grid-cols-2 items-center gap-1 rounded-xl bg-canvas p-1 text-[14px] leading-tight font-semibold shadow-sm ring-1 ring-line sm:text-[15px]"
      >
        <Link
          href="/connexion"
          aria-current={byEmail ? undefined : "page"}
          className={`rounded-lg px-2 py-2.5 text-center transition-all ${
            byEmail ? "text-muted hover:text-ink" : "bg-forest text-white"
          }`}
        >
          Téléphone
        </Link>
        <Link
          href="/connexion?mode=email"
          aria-current={byEmail ? "page" : undefined}
          className={`rounded-lg px-2 py-2.5 text-center transition-all ${
            byEmail ? "bg-forest text-white" : "text-muted hover:text-ink"
          }`}
        >
          E-mail
        </Link>
      </nav>

      <form action="/api/session/login" method="post" className="mt-7 space-y-5">
        <div>
          {byEmail ? (
            <>
              <Label htmlFor="email" className={LABEL}>
                  E-mail
              </Label>
              <div className="mt-2.5">
                <Input variant="auth" id="email" name="email" type="email" defaultValue={email} autoComplete="username" placeholder="example@email.com" required />
              </div>
            </>
          ): (
            <>
              <Label htmlFor="phone_number" className={LABEL}>
                Numéro de téléphone
              </Label>
              <div className="mt-2.5">
                <PhoneField id="phone_number" autoComplete="username" large required />
              </div>
            </>
          )}
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <Label htmlFor="password" className={LABEL} >
              Mot de passe
            </Label>
            <Link
              href={byEmail ? `/mot-de-passe-oublie?mode=email${email ? `&email=${encodeURIComponent(email)}` : ""}` : "/mot-de-passe-oublie"}
              className="text-[14px] font-semibold text-brand-700 hover:underline sm:text-[15px]"
            >
              Mot de passe oublié ?
            </Link>
          </div>
          <div className="mt-2.5">
            <PasswordInput
              variant="auth"
              id="password"
              name="password"
              autoComplete="current-password"
              placeholder="Votre mot de passe"
              icon={<Lock />}
              required
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-[14px] leading-5 font-medium text-ink select-none">
          <input type="checkbox" name="remember"  className="h-4 w-4 shrink-0 rounded accent-[var(--color-forest)]" />
          <span className="min-w-0 flex-1">
            Rester connecté sur cet ordinateur{" "}
          </span>
          <span className="font-medium text-muted">(30 jours)</span>
        </label>
        <Button type="submit" size="lg" className="h-12 w-full rounded-xl text-[16px]">
          Se connecter
          <ChevronRight aria-hidden />
        </Button>
      </form>

      <p className="mt-6 text-center text-[14px] leading-5 text-muted">
        {byEmail ? "Première connexion ?" : "Vous avez reçu un code d'invitation ?"}{" "}
        <Link
          href={byEmail ? `/activer?mode=email${email ? `&email=${encodeURIComponent(email)}` : ""}` : "/activer"}
          className="font-semibold text-brand-700 hover:underline"
        >
          Activer mon compte
        </Link>
      </p>
    </AuthLayout>
  );
}
