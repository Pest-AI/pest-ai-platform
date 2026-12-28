import { Eyebrow, Reveal } from "@/components/landing/shared";
import { PhoneFrame, media } from "./media";
import { PROOF_EN, PROOFS, ProofShot } from "./Proof";
import { bi, useDict, useI18n } from "@/i18n";

const STEPS = [
  {
    title: bi("Enregistrer au champ", "Record in the field"),
    text: bi(
      "L'agent enrôle le producteur et relève sa parcelle au GPS depuis son téléphone, même sans réseau.",
      "The agent enrols the farmer and maps their plot by GPS from a phone, even without a network.",
    ),
    visual: (
      <div className="rounded-[1.5rem] bg-mist px-10 py-8">
        <PhoneFrame className="max-w-[13rem]">
          <FieldHomeShot />
        </PhoneFrame>
      </div>
    ),
  },
  {
    title: bi("Identifier", "Identify"),
    text: bi(
      "La parcelle reçoit un AgroID permanent : son identifiant, son exploitant, sa surface mesurée.",
      "The plot receives a permanent AgroID: its identifier, its farmer, its measured area.",
    ),
    visual: <ProofShot {...PROOFS.registre} callouts={[{ x: 12, y: 21, label: "AgroID" }]} />,
  },
  {
    title: bi("Suivre", "Track"),
    text: bi(
      "Visites, problèmes au champ, opérations et récoltes pesées alimentent le suivi de la campagne.",
      "Visits, field problems, operations and weighed harvests feed into season tracking.",
    ),
    visual: (
      <ProofShot {...PROOFS.production} callouts={[{ x: 46, y: 37, label: "Récoltes pesées" }]} />
    ),
  },
  {
    title: bi("Rendre compte", "Report"),
    text: bi(
      "Les indicateurs des programmes se calculent seuls ; le rapport bailleur se fige et se télécharge.",
      "Programme indicators are calculated automatically; the donor report is locked and downloaded.",
    ),
    visual: (
      <ProofShot
        {...PROOFS.cadre}
        callouts={[{ x: 70, y: 63, label: "Cible atteinte", side: "left" }]}
      />
    ),
  },
];

function FieldHomeShot() {
  const L = useDict(PROOF_EN);
  return (
    <img
      src={media("terrain-accueil.webp")}
      alt={L(
        "Accueil de l'application terrain de PEST AI : producteurs, parcelles, diagnostic, enrôlement, visite",
      )}
      width={780}
      height={1688}
      loading="lazy"
      className="block h-auto w-full"
    />
  );
}

/** Page Produit : le parcours d'une donnée, du champ au rapport, en quatre étapes. */
export function DataJourney() {
  const { tr, t } = useI18n();
  return (
    <section id="parcours" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{tr("Comment ça marche", "How it works")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            {tr("Une donnée saisie une fois, utile à tous.", "Data entered once, useful to all.")}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            {tr(
              "Ce que l'agent enregistre au champ sert à la coopérative pour piloter sa campagne, puis à l'ONG pour rendre compte à son bailleur.",
              "What the agent records in the field helps the cooperative manage its season, then the NGO report to its donor.",
            )}
          </p>
        </Reveal>
        <ol className="mt-16 grid gap-6 md:grid-cols-2">
          {STEPS.map((s, i) => (
            <Reveal
              as="li"
              key={t(s.title)}
              delay={(i % 2) * 120}
              className="flex flex-col rounded-[1.75rem] bg-mist/60 p-6 ring-1 ring-border md:p-8"
            >
              <span className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-forest text-sm font-semibold text-on-dark tabular-nums">
                  {i + 1}
                </span>
                <h3 className="text-2xl">{t(s.title)}</h3>
              </span>
              <p className="mt-4 leading-relaxed text-ink-soft">{t(s.text)}</p>
              <div className="mt-6 flex flex-1 items-center">{s.visual}</div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
