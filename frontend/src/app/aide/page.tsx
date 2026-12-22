import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  KeyRound,
  Leaf,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sprout,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type * as React from "react";

import { StandalonePage } from "@/components/standalone-page";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { SUPPORT_EMAIL } from "@/lib/config";

export const metadata: Metadata = { title: "Aide et support" };

const PHONE = "+221 70 666 94 38";
const PHONE_LINK = "+221706669438";
const WHATSAPP = "https://wa.me/221706669438";

type Profile = "agronomist" | "cooperative" | "ngo" | "console";

type Guide = { icon: React.ComponentType<{ className?: string }>; title: string; steps: string[] };

/** Premiers pas, selon le profil. Phrases courtes : ce qu'on fait, où on clique. */
const GUIDES: Record<Profile, { label: string; guides: Guide[] }> = {
  agronomist: {
    label: "Agronome",
    guides: [
      {
        icon: CalendarDays,
        title: "Suivre mon programme",
        steps: [
          "Ouvrez À faire › Mon agenda : vos tâches du jour, de la semaine et du mois. Mes cultures : les cultures qui vous sont confiées, volet par volet.",
          "Ouvrez une tâche pour lire les consignes, puis « Je commence ».",
          "À la fin, « Terminer » et écrivez un court compte rendu : la personne qui vous l'a confiée est prévenue.",
        ],
      },
      {
        icon: BookOpen,
        title: "Valider la base de connaissances",
        steps: [
          "Référentiels › À valider : les fiches qui vous sont confiées.",
          "Relisez, corrigez si besoin, puis validez : la fiche devient visible pour les coopératives.",
          "Itinéraires, Calendriers et Rendements se renseignent de la même façon, culture par culture.",
        ],
      },
      {
        icon: Leaf,
        title: "Trancher un diagnostic",
        steps: [
          "Diagnostics : les demandes envoyées par les agents depuis le terrain, avec leurs photos.",
          "Confirmez ou corrigez le problème, puis écrivez le conseil, ou laissez un message vocal au producteur.",
          "Un cas difficile ? Proposez-le en Recherche pour en discuter avec l'équipe.",
        ],
      },
    ],
  },
  cooperative: {
    label: "Coopérative",
    guides: [
      {
        icon: Users,
        title: "Inscrire mes producteurs",
        steps: [
          "Producteurs › Nouveau producteur, ou l'agent terrain les enrôle depuis son téléphone.",
          "Chaque producteur reçoit son numéro d'adhérent.",
          "Équipe : invitez vos agents terrain et donnez à chacun son rôle.",
        ],
      },
      {
        icon: Sprout,
        title: "Suivre la campagne",
        steps: [
          "Campagnes : la saison en cours, ses étapes et ses dates.",
          "Parcelles : la carte de vos parcelles et leur état.",
          "Suivi : les demandes d'aide, les récoltes déclarées et les diagnostics.",
        ],
      },
    ],
  },
  ngo: {
    label: "ONG et partenaires",
    guides: [
      {
        icon: Sprout,
        title: "Suivre vos programmes",
        steps: [
          "Vos programmes et les coopératives qui y participent.",
          "Les chiffres sont regroupés : rien de personnel sur les producteurs.",
          "Une question sur un chiffre ? Écrivez-nous, nous vous répondons.",
        ],
      },
    ],
  },
  console: {
    label: "Console PEST AI",
    guides: [
      {
        icon: Users,
        title: "Ouvrir une organisation",
        steps: [
          "Organisations › Ouvrir une organisation : un assistant en 6 étapes.",
          "Organisations › Répertoire : les coopératives à rencontrer, en liste ou en Kanban.",
          "Utilisateurs et accès › Programme de l'équipe : les tâches des agronomes et le plan de démarrage.",
        ],
      },
    ],
  },
};

const FAQ = [
  {
    q: "J'ai oublié mon mot de passe.",
    a: "Sur la page de connexion, cliquez « Mot de passe oublié ? ». Avec un e-mail, vous recevez un lien valable une heure. Avec un téléphone, demandez à l'administrateur de votre organisation de réinitialiser votre accès : il vous donne un nouveau code.",
  },
  {
    q: "Comment changer mon mot de passe ?",
    a: "Menu en haut à droite › Mon profil › Mot de passe.",
  },
  {
    q: "Je ne vois pas mon organisation.",
    a: "Votre accès se fait sur invitation. Demandez à l'administrateur de votre organisation de vous inviter, puis acceptez l'invitation sur la page « Choisissez votre espace ».",
  },
  {
    q: "L'application mobile ne se synchronise pas.",
    a: "Les données saisies sans réseau sont gardées sur le téléphone et envoyées dès que la connexion revient. Ouvrez l'application avec du réseau, puis attendez la fin de l'envoi.",
  },
  {
    q: "Mes données sont-elles protégées ?",
    a: "Chaque organisation ne voit que ses propres données. Les ONG ne voient que des chiffres regroupés. Personne chez PEST AI ne vous demandera votre mot de passe.",
  },
];

function profilesOf(me: { is_platform_admin: boolean; memberships: { status: string; roles: string[]; organization_type: string }[] }): Profile[] {
  const active = me.memberships.filter((m) => m.status === "active");
  const out: Profile[] = [];
  if (me.is_platform_admin) out.push("console");
  if (active.some((m) => m.roles.includes("agronomist"))) out.push("agronomist");
  if (active.some((m) => ["cooperative", "union"].includes(m.organization_type) && !m.roles.every((r) => r === "agronomist")))
    out.push("cooperative");
  if (active.some((m) => ["ngo", "institution", "public_agency", "company"].includes(m.organization_type))) out.push("ngo");
  return out.length ? out : ["cooperative"];
}

/** Lot 31 : guide court selon le profil, questions fréquentes et contacts. */
export default async function HelpPage() {
  const api = await getApi();
  const { data: me } = await api.GET("/api/v1/me/");
  if (!me) redirect("/connexion?erreur=session");
  const profiles = profilesOf(me);

  return (
    <StandalonePage
      user={me}
      overline={`Bonjour ${me.first_name}`}
      title="Aide et support"
      subtitle="Les gestes essentiels pour bien démarrer, et comment nous joindre."
    >
      <div className="space-y-5">
        {profiles.map((p) => (
          <section key={p} aria-labelledby={`guide-${p}`}>
            <h2 id={`guide-${p}`} className="mb-3 text-[13px] font-bold text-muted">
              Premiers pas · {GUIDES[p].label}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {GUIDES[p].guides.map((g) => (
                <Card key={g.title} className="rounded-2xl p-5">
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-forest">
                    <g.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-3 font-display text-[16px] font-bold">{g.title}</h3>
                  <ol className="mt-3 space-y-2.5">
                    {g.steps.map((step, i) => (
                      <li key={step} className="flex gap-3 text-[14px] leading-[21px]">
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gold text-[12px] font-bold text-deep">
                          {i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </Card>
              ))}
            </div>
          </section>
        ))}

        <section aria-labelledby="faq">
          <h2 id="faq" className="mb-3 text-[13px] font-bold text-muted">
            Questions fréquentes
          </h2>
          <Card className="divide-y divide-line rounded-2xl">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold">
                  {f.q}
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                </summary>
                <p className="mt-2 text-[14px] leading-[22px] text-muted">{f.a}</p>
              </details>
            ))}
          </Card>
        </section>

        <section aria-labelledby="contact" className="overflow-hidden rounded-3xl bg-forest text-white shadow-card">
          <div className="p-6 sm:p-7">
            <h2 id="contact" className="font-display text-[20px] font-bold text-white">
              Besoin de nous parler ?
            </h2>
            <p className="mt-1 text-[14px] text-white/80">Une question, un blocage, une idée : l&apos;équipe PEST AI vous répond.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <Contact icon={Phone} label="Appeler" value={PHONE} href={`tel:${PHONE_LINK}`} />
              <Contact icon={MessageCircle} label="WhatsApp" value={PHONE} href={WHATSAPP} />
              <Contact icon={Mail} label="E-mail" value={SUPPORT_EMAIL} href={`mailto:${SUPPORT_EMAIL}`} />
            </div>
            <p className="mt-5 flex items-start gap-2 text-[13px] text-white/75">
              <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
              Cité Vauvert, Sor, Saint-Louis, Sénégal
            </p>
          </div>
          <p className="flex items-center gap-2 bg-black/15 px-6 py-3 text-[12px] text-white/75 sm:px-7">
            <KeyRound className="size-4 shrink-0" aria-hidden />
            Nous ne vous demanderons jamais votre mot de passe ni votre code.
          </p>
        </section>

        <p className="text-center text-[13px] text-muted">
          Documentation détaillée :{" "}
          <a href="https://docs.pestai.africa" className="font-semibold text-forest hover:underline">
            docs.pestai.africa
          </a>
        </p>
      </div>
    </StandalonePage>
  );
}

function Contact({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  href: string;
}) {
  return (
    <a href={href} className="group rounded-2xl bg-white/10 p-4 transition-colors hover:bg-white/15">
      <Icon className="size-5 text-gold" aria-hidden />
      <span className="mt-2 block text-[12px] text-white/70">{label}</span>
      <span className="mt-0.5 block text-[14px] font-semibold break-words">{value}</span>
    </a>
  );
}
