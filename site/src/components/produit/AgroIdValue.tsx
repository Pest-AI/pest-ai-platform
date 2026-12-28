import { BadgeCheck, Fingerprint, Gauge, History, Scale, UserCheck } from "lucide-react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { useDict } from "@/i18n";

const STEPS = [
  {
    icon: Fingerprint,
    title: "Une identité",
    text: "Chaque parcelle reçoit un AgroID permanent, avec son QR code : contour mesuré, exploitant, foncier, sol. Il n'est jamais réattribué.",
    status: "Disponible",
  },
  {
    icon: History,
    title: "Un historique vérifié",
    text: "Campagne après campagne, l'AgroID accumule les cycles, les récoltes pesées et confirmées, les visites, les diagnostics et le suivi satellite.",
    status: "Disponible",
  },
  {
    icon: Gauge,
    title: "Une valeur : le SFA",
    text: "Le score de fiabilité agricole résume cet historique pour éclairer le financement et l'assurance, facteur par facteur.",
    status: "En déploiement",
  },
];

const RULES = [
  {
    icon: Scale,
    text: "Le SFA n'est pas un score de crédit : il documente la fiabilité d'une exploitation, la décision reste au financeur.",
  },
  {
    icon: UserCheck,
    text: "Son accès dépend des droits de chaque acteur et du consentement du producteur.",
  },
  {
    icon: BadgeCheck,
    text: "PEST AI n'est ni une banque ni un assureur : la plateforme fournit des preuves, pas des crédits.",
  },
];

const AGROID_EN: Record<string, string> = {
  "Une identité": "An identity",
  "Chaque parcelle reçoit un AgroID permanent, avec son QR code : contour mesuré, exploitant, foncier, sol. Il n'est jamais réattribué.":
    "Every plot receives a permanent AgroID with its QR code: measured boundary, farmer, land tenure, soil. It is never reassigned.",
  Disponible: "Available",
  "Un historique vérifié": "A verified history",
  "Campagne après campagne, l'AgroID accumule les cycles, les récoltes pesées et confirmées, les visites, les diagnostics et le suivi satellite.":
    "Season after season, the AgroID builds up crop cycles, weighed and confirmed harvests, visits, diagnoses and satellite monitoring.",
  "Une valeur : le SFA": "A value: the SFA",
  "Le score de fiabilité agricole résume cet historique pour éclairer le financement et l'assurance, facteur par facteur.":
    "The agricultural reliability score summarises this history to inform lending and insurance, factor by factor.",
  "En déploiement": "Rolling out",
  "Le SFA n'est pas un score de crédit : il documente la fiabilité d'une exploitation, la décision reste au financeur.":
    "The SFA is not a credit score: it documents a farm's reliability, and the decision stays with the lender.",
  "Son accès dépend des droits de chaque acteur et du consentement du producteur.":
    "Access to it depends on each party's rights and on the farmer's consent.",
  "PEST AI n'est ni une banque ni un assureur : la plateforme fournit des preuves, pas des crédits.":
    "PEST AI is neither a bank nor an insurer: the platform provides evidence, not loans.",
  "De l'AgroID au financement": "From AgroID to financing",
  "Chaque parcelle construit son dossier, saison après saison.":
    "Every plot builds its own record, season after season.",
  "L'AgroID est le socle de PEST AI OS : tout ce qui est fait sur une parcelle s'y rattache, et devient une preuve utilisable par la coopérative, l'ONG ou le financeur.":
    "The AgroID is the foundation of PEST AI OS: everything done on a plot is linked to it and becomes evidence the cooperative, NGO or lender can use.",
};

/** Page Produit : de l'AgroID au financement, avec les règles qui l'encadrent. */
export function AgroIdValue() {
  const L = useDict(AGROID_EN);
  return (
    <section id="agroid" className="scroll-mt-24 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{L("De l'AgroID au financement")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
            {L("Chaque parcelle construit son dossier, saison après saison.")}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            {L(
              "L'AgroID est le socle de PEST AI OS : tout ce qui est fait sur une parcelle s'y rattache, et devient une preuve utilisable par la coopérative, l'ONG ou le financeur.",
            )}
          </p>
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={s.title}
              delay={i * 100}
              className="rounded-[1.75rem] bg-paper p-7 ring-1 ring-border"
            >
              <span className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-forest text-on-dark">
                  <s.icon className="size-5" aria-hidden />
                </span>
                <span
                  className={
                    s.status === "Disponible"
                      ? "rounded-full bg-leaf/10 px-3 py-1 text-xs font-semibold text-forest"
                      : "rounded-full bg-sun/20 px-3 py-1 text-xs font-semibold text-[#8a6200]"
                  }
                >
                  {L(s.status)}
                </span>
              </span>
              <h3 className="mt-6 text-2xl">
                {i + 1}. {L(s.title)}
              </h3>
              <p className="mt-3 leading-relaxed text-ink-soft">{L(s.text)}</p>
            </Reveal>
          ))}
        </ol>
        <Reveal className="mt-4 grid gap-4 rounded-[1.75rem] bg-forest-deep p-6 text-on-dark md:grid-cols-3 md:p-8">
          {RULES.map((r) => (
            <p key={r.text} className="flex gap-3 leading-relaxed text-on-dark-soft">
              <r.icon className="mt-0.5 size-5 shrink-0 text-sun" aria-hidden />
              {L(r.text)}
            </p>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
