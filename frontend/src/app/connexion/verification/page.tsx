import { ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthLayout } from "@/components/auth-layout";
import { QrCode } from "@/components/qr-code";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { API_BASE_URL } from "@/lib/config";
import { MFA_COOKIE } from "@/lib/session";

export const metadata: Metadata = { title: "Vérification" };

const ERRORS: Record<string, string> = {
  code: "Code incorrect ou expiré. Entrez le code affiché en ce moment ; si l'erreur continue, vérifiez l'heure de votre téléphone.",
  secours: "Code de secours incorrect ou déjà utilisé.",
  tentatives: "Trop d'essais. Patientez une minute avant de réessayer.",
  serveur: "Le serveur ne répond pas. Réessayez dans un instant.",
};

const LABEL = "leading-[24px] font-medium text-ink text-[16px] sm:text-[18px] sm:leading-[24px]";

/** Clé lisible : groupes de 4 caractères. */
function groups(secret: string) {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

type Setup = { secret: string; otpauth_url: string };

async function loadSetup(token: string): Promise<Setup | "expired" | "enabled" | "error"> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/auth/mfa/setup/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfa_token: token }),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 400) return "expired";
    if (res.status === 409) return "enabled";
    if (!res.ok) return "error";
    return (await res.json()) as Setup;
  } catch {
    return "error";
  }
}

/**
 * Double authentification des comptes console (Sécurité 2) : après le mot de passe.
 * Première fois : QR code à scanner ; ensuite : code à 6 chiffres, ou code de secours.
 */
export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ erreur?: string; secours?: string }> }) {
  const { erreur, secours } = await searchParams;
  const raw = (await cookies()).get(MFA_COOKIE)?.value ?? "";
  if (!raw.includes(".")) redirect("/connexion?erreur=etape");
  const token = raw.slice(2);
  let setup: Setup | null = null;
  if (raw.startsWith("s.")) {
    const loaded = await loadSetup(token);
    if (loaded === "expired") redirect("/connexion?erreur=etape");
    if (loaded === "error") redirect("/connexion?erreur=serveur");
    if (loaded !== "enabled") setup = loaded;
  }
  const useRecovery = !setup && secours === "1";
  const error = erreur ? (ERRORS[erreur] ?? ERRORS.serveur) : null;

  return (
    <AuthLayout align={setup ? "top" : "center"}>
      <p className="text-[13px] leading-5 font-bold tracking-[0.14em] text-brand-700 uppercase">Double authentification</p>
      <h1 className="mt-2 text-[28px] leading-8 sm:text-[36px] sm:leading-10 font-bold tracking-tight">
        {setup ? "Protégez la console" : useRecovery ? "Code de secours" : "Code de vérification"}
      </h1>
      <p className="mt-3 max-w-[380px] text-[15px] leading-[22px] sm:leading-[25px] text-muted">
        {setup
          ? "Votre compte a accès à la console PEST AI. À chaque connexion, un code de votre téléphone sera demandé en plus du mot de passe."
          : useRecovery
            ? "Entrez l'un des codes de secours notés à l'activation. Chaque code ne sert qu'une fois."
            : "Ouvrez votre application d'authentification et entrez le code à 6 chiffres affiché pour PEST AI."}
      </p>

      {error ? (
        <div className="mt-6">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {setup ? (
        <ol className="mt-7 space-y-6 text-[15px] leading-[22px]">
          <li className="flex gap-3.5">
            <Step n={1} />
            <div>
              <p className="font-semibold text-ink">Installez une application d&apos;authentification</p>
              <p className="mt-1 text-muted">Google Authenticator ou Microsoft Authenticator, gratuites sur Android et iPhone.</p>
            </div>
          </li>
          <li className="flex gap-3.5">
            <Step n={2} />
            <div className="min-w-0">
              <p className="font-semibold text-ink">Ajoutez PEST AI en scannant ce QR code</p>
              <div className="mt-3 inline-block rounded-xl border border-line p-3">
                <QrCode value={setup.otpauth_url} size={176} label="QR code à scanner avec l'application d'authentification" />
              </div>
              <p className="mt-3 text-[13px] text-muted">Pas de caméra ? Choisissez « Saisir une clé » dans l&apos;application et entrez :</p>
              <p className="mt-1.5 rounded-lg bg-surface px-3 py-2 font-mono text-[14px] tracking-wide break-words text-ink select-all">
                {groups(setup.secret)}
              </p>
            </div>
          </li>
          <li className="flex gap-3.5">
            <Step n={3} />
            <p className="font-semibold text-ink">Entrez le code à 6 chiffres affiché par l&apos;application</p>
          </li>
        </ol>
      ) : null}

      <form action="/api/session/mfa" method="post" className="mt-7 space-y-6">
        {useRecovery ? <input type="hidden" name="secours" value="1" /> : null}
        <div>
          <Label htmlFor="code" className={LABEL}>
            {useRecovery ? "Code de secours" : "Code à 6 chiffres"}
          </Label>
          <div className="mt-2.5">
            {useRecovery ? (
              <Input variant="auth" id="code" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="XXXXX-XXXXX" maxLength={16} icon={<KeyRound />} required autoFocus />
            ) : (
              <Input
                variant="auth"
                id="code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9 ]{6,7}"
                maxLength={7}
                placeholder="123 456"
                className="tabular"
                icon={<ShieldCheck />}
                required
                autoFocus
              />
            )}
          </div>
        </div>
        <Button type="submit" size="lg" className="h-[52px] w-full rounded-xl text-[16px]">
          {setup ? "Activer et continuer" : "Vérifier et continuer"}
          <ChevronRight aria-hidden />
        </Button>
      </form>

      <div className="mt-6 flex flex-col gap-2.5 text-[14px] sm:text-[15px]">
        {!setup ? (
          <Link href={useRecovery ? "/connexion/verification" : "/connexion/verification?secours=1"} className="font-semibold text-brand-700 hover:underline">
            {useRecovery ? "Utiliser le code de l'application" : "Téléphone indisponible ? Utiliser un code de secours"}
          </Link>
        ) : null}
        <Link href="/connexion" className="font-semibold text-muted hover:text-ink">
          Revenir à la connexion
        </Link>
      </div>
      {!setup ? (
        <p className="mt-5 text-[13px] leading-5 text-muted">
          Téléphone perdu et plus de code de secours : écrivez à{" "}
          <a href="mailto:contact@pestai.africa" className="font-semibold text-forest hover:underline">
            contact@pestai.africa
          </a>
          . Un autre administrateur vérifiera votre identité avant de réinitialiser l&apos;accès.
        </p>
      ) : null}
    </AuthLayout>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-[14px] font-bold text-forest">
      {n}
    </span>
  );
}
