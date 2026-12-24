import { BadgeCheck, Building2, KeyRound, Mail, Phone, ShieldCheck, Smartphone, SmartphoneNfc, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type * as React from "react";

import { StandalonePage } from "@/components/standalone-page";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { formatPhone } from "@/lib/phone";
import { ORGANIZATION_TYPE_LABELS, ROLE_LABELS, formatDate } from "@/lib/spaces";

import { PasswordForm, ProfileForm, RecoveryCodesForm } from "./forms";

export const metadata: Metadata = { title: "Mon profil" };

/**
 * Lot 31 : vérifier ses informations et ses accès, changer son mot de passe. Le téléphone
 * (identifiant de connexion) et l'e-mail ne se changent pas ici : PEST AI s'en occupe, pour
 * qu'on ne perde pas l'accès à son compte.
 */
export default async function ProfilePage() {
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  const access = me.memberships.filter((m) => m.status === "active" || m.status === "invited");

  return (
    <StandalonePage user={me} overline="Mon compte" title="Mon profil" subtitle="Vérifiez vos informations et gardez votre compte en sécurité.">
      <div className="space-y-5">
        <Card className="rounded-2xl p-5 sm:p-6">
          <SectionTitle icon={UserRound} title="Mes informations" />
          <dl className="mt-4 grid gap-3 rounded-xl bg-surface p-4 text-[14px] sm:grid-cols-2">
            <Info icon={Phone} label="Téléphone de connexion">
              <span className="tabular font-mono">{formatPhone(me.phone_number)}</span>
            </Info>
            <Info icon={Mail} label="E-mail">
              {me.email || <span className="text-muted">Non renseigné</span>}
            </Info>
            <Info icon={BadgeCheck} label="Compte créé le">{formatDate(me.date_joined)}</Info>
            <Info icon={Smartphone} label="Code PIN de l'application mobile">
              {me.has_pin ? "Choisi" : <span className="text-muted">Pas encore choisi</span>}
            </Info>
          </dl>
          <p className="mt-2 text-[12px] text-muted">
            Pour changer de téléphone ou d&apos;e-mail, écrivez à{" "}
            <a href="mailto:contact@pestai.africa" className="font-semibold text-forest hover:underline">
              contact@pestai.africa
            </a>{" "}
            : ce sont vos identifiants de connexion.
          </p>
          <div className="mt-5">
            <ProfileForm firstName={me.first_name} lastName={me.last_name} language={me.preferred_language ?? "fr"} />
          </div>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <SectionTitle icon={Building2} title="Mes accès" />
          <ul className="mt-4 divide-y divide-line">
            {me.is_platform_admin ? (
              <li className="flex items-center justify-between gap-3 py-3">
                <span>
                  <span className="block text-[14px] font-semibold">Console d&apos;administration</span>
                  <span className="block text-[12px] text-muted">Plateforme PEST AI</span>
                </span>
                <span className="rounded-full bg-night px-2.5 py-1 text-[12px] font-semibold text-white">Super-admin</span>
              </li>
            ) : null}
            {access.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">{m.organization_name}</span>
                  <span className="block text-[12px] text-muted">
                    {ORGANIZATION_TYPE_LABELS[m.organization_type] ?? m.organization_type}
                    {m.status === "invited" ? " · invitation à accepter" : ""}
                  </span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {m.roles.map((r) => (
                    <span key={r} className="rounded-full bg-brand-50 px-2.5 py-1 text-[12px] font-semibold text-forest">
                      {ROLE_LABELS[r] ?? r}
                    </span>
                  ))}
                </span>
              </li>
            ))}
            {!access.length && !me.is_platform_admin ? (
              <li className="py-3 text-[14px] text-muted">Aucun accès pour l&apos;instant.</li>
            ) : null}
          </ul>
        </Card>

        <Card className="rounded-2xl p-5 sm:p-6">
          <SectionTitle icon={KeyRound} title="Mot de passe" />
          <p className="mt-1 text-[13px] text-muted">
            Changez-le si vous pensez que quelqu&apos;un le connaît. Oublié ?{" "}
            <Link href="/mot-de-passe-oublie" className="font-semibold text-forest hover:underline">
              Réinitialiser le mot de passe
            </Link>
          </p>
          <div className="mt-4">
            <PasswordForm />
          </div>
        </Card>

        {me.is_platform_admin ? (
          <Card className="rounded-2xl p-5 sm:p-6">
            <SectionTitle icon={SmartphoneNfc} title="Double authentification" />
            <p className="mt-1 text-[13px] text-muted">
              Votre compte a accès à la console : un code de votre application d&apos;authentification est demandé à chaque connexion.
            </p>
            <dl className="mt-4 grid gap-3 rounded-xl bg-surface p-4 text-[14px] sm:grid-cols-2">
              <Info icon={ShieldCheck} label="État">
                {me.mfa_enabled ? "Activée" : <span className="text-muted">À activer à la prochaine connexion</span>}
              </Info>
              <Info icon={KeyRound} label="Codes de secours restants">
                <span className={me.mfa_enabled && me.mfa_recovery_codes_left <= 3 ? "text-warning" : undefined}>
                  {me.mfa_enabled ? `${me.mfa_recovery_codes_left} sur 10` : "-"}
                </span>
              </Info>
            </dl>
            {me.mfa_enabled ? (
              <div className="mt-4">
                <RecoveryCodesForm />
              </div>
            ) : null}
            <p className="mt-3 text-[12px] text-muted">
              Téléphone perdu et plus de code de secours : écrivez à{" "}
              <a href="mailto:contact@pestai.africa" className="font-semibold text-forest hover:underline">
                contact@pestai.africa
              </a>
              . Un autre administrateur vérifie votre identité, puis réinitialise l&apos;accès.
            </p>
          </Card>
        ) : null}

        <p className="flex items-center justify-center gap-2 text-[12px] text-muted">
          <ShieldCheck className="size-4" aria-hidden />
          PEST AI ne vous demandera jamais votre mot de passe par téléphone ou par message.
        </p>
      </div>
    </StandalonePage>
  );
}

function SectionTitle({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <h2 className="flex items-center gap-2.5 font-display text-[17px] font-bold">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-forest">
        <Icon className="size-4.5" aria-hidden />
      </span>
      {title}
    </h2>
  );
}

function Info({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <dt className="text-[12px] text-muted">{label}</dt>
        <dd className="mt-0.5 font-medium break-words">{children}</dd>
      </div>
    </div>
  );
}
