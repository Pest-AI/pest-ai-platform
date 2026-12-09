import { ArrowRight, Lock, Mail } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AuthLayout } from "@/components/auth-layout";
import { PasswordInput } from "@/components/password-input";
import { PhoneField } from "@/components/phone-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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

const LABEL = "text-[16px] leading-[22px] font-medium text-ink";
const FIELD = "h-[52px] rounded-xl border-line-strong";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; deconnecte?: string; active?: string}>;
}) {
  const { erreur, deconnecte, active} = await searchParams;
  const error = erreur ? (ERRORS[erreur] ?? ERRORS.serveur) : null;

  return (
    <AuthLayout>
      <p className="text-[13px] leading-5 font-bold tracking-[0.14em] text-brand-700 uppercase">Espace coopérative</p>
      <h1 className="mt-2 text-[36px] leading-10 font-bold tracking-tight">Heureux de vous revoir</h1>
      <p className="mt-3 max-w-[330px] text-[18px] leading-[25px] text-muted">Accédez à votre espace PEST AI OS</p>

      <div className="mt-6 space-y-3 empty:hidden">
        {error ? <Alert>{error}</Alert> : null}
        {deconnecte ? <Alert tone="info">Vous êtes déconnecté.</Alert> : null}
        {active ? <Alert tone="info">Compte activé. Connectez-vous avec votre nouveau mot de passe.</Alert> : null}
      </div>

      <form action="/api/session/login" method="post" className="mt-[30px] space-y-[34px]">
        <div>
          <Label htmlFor="phone_number" className={LABEL}>
            {"Numéro de téléphone"}
          </Label>
          <div className="mt-2.5">
              <PhoneField id="phone_number" autoComplete="username" large required />
          </div>
        </div>

        <div>
          <Label htmlFor="password" className={LABEL}>
            Mot de passe
          </Label>
          <div className="mt-2.5">
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              placeholder="Votre mot de passe"
              icon={<Lock />}
              className={FIELD}
              required
            />
          </div>
        </div>

        <label className="-mt-3 flex cursor-pointer items-center gap-3 text-[14px] font-semibold text-ink select-none">
          <input type="checkbox" name="remember" className="size-5 rounded-md accent-[var(--color-forest)]" />
          Rester connecté sur cet ordinateur
          <span className="font-medium text-muted">(30 jours)</span>
        </label>

        <Button type="submit" size="lg" className="h-[54px] w-full rounded-xl text-[17px] font-semibold">
          Se connecter
          <ArrowRight aria-hidden />
        </Button>
      </form>

      <div className="my-6 flex items-center gap-4 text-[13px] text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        ou
        <span className="h-px flex-1 bg-line" />
      </div>

      <Link
        href="/activer"
        className="group flex gap-3.5 rounded-xl border-l-4 border-leaf bg-brand-50 px-4 py-4 transition-colors hover:bg-brand-100"
      >
        <Mail className="mt-0.5 size-6 shrink-0 text-brand-700" aria-hidden />
        <span>
          <span className="block text-[15px] font-semibold text-ink">
            {"Avez-vous reçu un code d'invitation ?"}
          </span>
          <span className="mt-0.5 block text-[13px] leading-5 text-muted">
            {"Activez votre compte avec le code transmis par votre organisation ou coopérative."}
          </span>
        </span>
      </Link>
    </AuthLayout>
  );
}