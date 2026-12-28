import {
  Database,
  EyeOff,
  FileCheck2,
  History,
  KeyRound,
  ShieldCheck,
  Share2,
  UserCheck,
} from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { useDict } from "@/i18n";

const TRUST = [
  {
    icon: EyeOff,
    title: "Chiffres agrégés",
    text: "Les ONG et les institutions voient des chiffres par coopérative ; tout chiffre portant sur moins de 5 personnes est masqué.",
  },
  {
    icon: UserCheck,
    title: "Consentement du producteur",
    text: "Le producteur accepte ou refuse les SMS ; l'accès à ses parcelles suit des règles explicites.",
  },
  {
    icon: KeyRound,
    title: "Accès contrôlés",
    text: "Chaque personne voit ce que son rôle autorise ; la console d'administration exige une double authentification.",
  },
  {
    icon: Database,
    title: "Données sauvegardées",
    text: "La base de données est sauvegardée automatiquement chaque jour, en dehors du serveur principal.",
  },
  {
    icon: Share2,
    title: "Partage décidé par la coopérative",
    text: "Une ONG ne voit les parcelles d'une coopérative que si celle-ci l'autorise ; elle peut retirer cet accord à tout moment.",
  },
  {
    icon: History,
    title: "Consultations enregistrées",
    text: "Chaque consultation détaillée et chaque changement important sont inscrits dans un journal.",
  },
  {
    icon: FileCheck2,
    title: "Valeurs vérifiées",
    text: "Une valeur déclarée exige une pièce justificative et la validation d'une seconde personne ; une valeur calculée ne se modifie pas à la main.",
  },
  {
    icon: ShieldCheck,
    title: "Validation agronomique",
    text: "Aucun diagnostic ni conseil phytosanitaire ne part vers un producteur sans la validation d'un agronome.",
  },
];

const TRUST_EN: Record<string, string> = {
  "Chiffres agrégés": "Aggregated figures",
  "Les ONG et les institutions voient des chiffres par coopérative ; tout chiffre portant sur moins de 5 personnes est masqué.":
    "NGOs and institutions see figures by cooperative; any figure covering fewer than 5 people is hidden.",
  "Consentement du producteur": "Farmer consent",
  "Le producteur accepte ou refuse les SMS ; l'accès à ses parcelles suit des règles explicites.":
    "Farmers accept or decline SMS; access to their plots follows explicit rules.",
  "Accès contrôlés": "Controlled access",
  "Chaque personne voit ce que son rôle autorise ; la console d'administration exige une double authentification.":
    "Each person sees what their role allows; the admin console requires two-factor authentication.",
  "Données sauvegardées": "Backed-up data",
  "La base de données est sauvegardée automatiquement chaque jour, en dehors du serveur principal.":
    "The database is backed up automatically every day, outside the main server.",
  "Partage décidé par la coopérative": "Sharing decided by the cooperative",
  "Une ONG ne voit les parcelles d'une coopérative que si celle-ci l'autorise ; elle peut retirer cet accord à tout moment.":
    "An NGO only sees a cooperative's plots if the cooperative allows it, and the cooperative can withdraw that consent at any time.",
  "Consultations enregistrées": "Logged access",
  "Chaque consultation détaillée et chaque changement important sont inscrits dans un journal.":
    "Every detailed view and every significant change is recorded in a log.",
  "Valeurs vérifiées": "Verified values",
  "Une valeur déclarée exige une pièce justificative et la validation d'une seconde personne ; une valeur calculée ne se modifie pas à la main.":
    "A reported value requires supporting evidence and validation by a second person; a calculated value cannot be edited by hand.",
  "Validation agronomique": "Agronomic validation",
  "Aucun diagnostic ni conseil phytosanitaire ne part vers un producteur sans la validation d'un agronome.":
    "No diagnosis or crop protection advice reaches a farmer without an agronomist's validation.",
  "Sécurité et gouvernance des données": "Data security and governance",
  "Les données restent protégées, leur partage reste maîtrisé.":
    "Data stays protected, and sharing stays under control.",
};

/** Page Produit : la sécurité, la protection et la gouvernance des données. */
export function Trust() {
  const L = useDict(TRUST_EN);
  return (
    <>
      <section
        id="donnees"
        className="scroll-mt-24 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-28"
      >
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="mx-auto max-w-3xl text-center">
            <Eyebrow tone="light" className="justify-center">
              {L("Sécurité et gouvernance des données")}
            </Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
              {L("Les données restent protégées, leur partage reste maîtrisé.")}
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t, i) => (
              <Reveal
                key={t.title}
                delay={i * 100}
                className="rounded-[1.5rem] border border-line-dark p-7"
              >
                <span className="grid size-11 place-items-center rounded-full bg-on-dark/10 text-sun">
                  <t.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-6 text-xl">{L(t.title)}</h3>
                <p className="mt-3 leading-relaxed text-on-dark-soft">{L(t.text)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
