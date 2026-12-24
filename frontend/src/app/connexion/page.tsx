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
  etape: "L'étape de vérification a expiré (5 minutes). Reconnectez-vous.",
  terrain:
    "Le Web OS est réservé aux administrateurs, gérants, agronomes et gestionnaires de programme. Votre compte s'utilise dans l'application terrain : terrain.pestai.africa.",
};

const LABEL = "leading-[24px] font-medium text-ink text-[16px] sm:text-[18px] sm:leading-[24px]";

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
      <p className="text-[13px] leading-5 font-bold tracking-[0.14em] text-brand-700 uppercase">Connexion</p>
      <h1 className="mt-2 text-[28px] leading-8 sm:text-[36px] sm:leading-10 font-bold tracking-tight">Heureux de vous revoir</h1>
      <p className="mt-3 max-w-[330px] text-[15px] leading-[22px] sm:leading-[25px] text-muted">Accédez à votre espace PEST AI OS</p>

      <div className="mt-6 space-y-3 empty:hidden">
        {error ? <Alert>{error}</Alert> : null}
        {deconnecte ? <Alert tone="info">Vous êtes déconnecté.</Alert> : null}
        {active ? <Alert tone="info">Compte activé. Connectez-vous avec votre nouveau mot de passe.</Alert> : null}
        {reinitialise ? <Alert tone="info">Mot de passe changé. Connectez-vous avec le nouveau.</Alert> : null}
      </div>

      <nav
        aria-label="Identifiant"
        className="mt-7 grid grid-cols-2 items-center gap-1.5 rounded-2xl bg-subtle p-1.5 text-[14px] leading-tight sm:text-[16px] font-semibold"
      >
        <Link
          href="/connexion"
          aria-current={byEmail ? undefined : "page"}
          className={`rounded-xl px-2 py-2.5 sm:py-3 text-center transition-all ${
            byEmail
              ? "text-muted hover:text-ink"
              : "bg-canvas text-ink shadow-sm"
          }`}
        >
          Téléphone
        </Link>
        <Link
          href="/connexion?mode=email"
          aria-current={byEmail ? "page" : undefined}
          className={`rounded-xl px-2 py-2.5 sm:py-3 text-center transition-all ${
            byEmail
              ? "bg-canvas text-ink shadow-sm"
              : "text-muted hover:text-ink"
          }`}
        >
          E-mail (agronomes, ONG)
        </Link>
      </nav>

      <form action="/api/session/login" method="post" className="mt-[30px] space-y-[34px]">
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

        <label className="-mt-3 flex cursor-pointer gap-3 items-start text-[14px] leading-5 sm:items-center sm:text-[15px] font-semibold text-ink select-none">
          <input type="checkbox" name="remember"  className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0 sm:h-5 sm:w-5 rounded-md accent-[var(--color-forest)]" />
          <span className="min-w-0 flex-1">
            Rester connecté sur cet ordinateur{" "}
          </span>
          <span className="font-medium text-muted">(30 jours)</span>
        </label>
        <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[16px]">
          Se connecter
          <ChevronRight aria-hidden />
        </Button>
      </form>

      <div className="my-6 flex items-center gap-4 text-[15px] text-muted" aria-hidden>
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
          <span className="block text-[15px] leading-5 sm:text-[16px] font-semibold text-ink">
            {byEmail ? "Première connexion avec un code provisoire ?" : "Avez-vous reçu un code d'invitation ?"}
          </span>
          <span className="mt-0.5 block mt-1 text-[13px] leading-[18px] sm:text-[14px] sm:leading-5 text-muted">
            {byEmail
              ? "Saisissez le code reçu de PEST AI, puis choisissez votre mot de passe avant d'accéder à votre espace."
              : "Activez votre compte avec le code transmis par votre organisation ou coopérative."}          </span>
        </span>
      </Link>
    </AuthLayout>
  );
}
