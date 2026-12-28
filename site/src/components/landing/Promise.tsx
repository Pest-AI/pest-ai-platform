import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ProductionProof, RapportProof, RegistreProof } from "@/components/clients/visuals";
import { Eyebrow, Reveal } from "./shared";
import { bi, useI18n } from "@/i18n";

const STEPS = [
  {
    id: "savoir",
    kicker: bi("Savoir", "Know"),
    title: bi(
      "Qui produit quoi, où, et sur combien d'hectares.",
      "Who grows what, where, and on how many hectares.",
    ),
    text: bi(
      "Chaque membre est enregistré une seule fois. Chaque parcelle est mesurée au GPS et reçoit un AgroID permanent. La coopérative a enfin un registre fiable.",
      "Each member is registered once. Each plot is measured by GPS and receives a permanent AgroID. The cooperative finally has a reliable register.",
    ),
    visual: <RegistreProof />,
    link: { to: "/cooperatives", label: bi("Pour les coopératives", "For cooperatives") },
  },
  {
    id: "suivre",
    kicker: bi("Suivre", "Track"),
    title: bi(
      "La campagne, au fil des jours, jusqu'à la récolte.",
      "The season, day by day, all the way to harvest.",
    ),
    text: bi(
      "Les agents planifient leurs visites, signalent les problèmes au champ et pèsent les récoltes. La production attendue et récoltée se met à jour toute seule.",
      "Agents plan their visits, report problems in the field and weigh the harvest. Expected and harvested production update automatically.",
    ),
    visual: <ProductionProof />,
    link: { to: "/cooperatives", label: bi("Voir le suivi de campagne", "See season tracking") },
  },
  {
    id: "prouver",
    kicker: bi("Prouver", "Prove"),
    title: bi(
      "Des chiffres que le bailleur, l'acheteur ou la banque peuvent vérifier.",
      "Figures that donors, buyers and banks can verify.",
    ),
    text: bi(
      "Les indicateurs des programmes se calculent depuis le terrain. Le rapport bailleur se fige et se télécharge en PDF ou en Excel, sans enquête de plus.",
      "Programme indicators are calculated from field data. The donor report is locked and downloaded as PDF or Excel, with no extra survey.",
    ),
    visual: <RapportProof />,
    link: { to: "/ong", label: bi("Pour les ONG et programmes", "For NGOs and programmes") },
  },
];

/** Accueil : ce que PEST AI change, en trois temps, chacun avec sa preuve (lot Site 3b). */
export function Promise() {
  const { tr, t, lp } = useI18n();
  return (
    <section id="os" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">
            {tr("Ce que PEST AI change", "What PEST AI changes")}
          </Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">
            {tr("Savoir. Suivre. Prouver.", "Know. Track. Prove.")}
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            {tr(
              "PEST AI OS est le registre et le suivi numériques des organisations agricoles : chaque producteur, chaque parcelle, chaque récolte, du champ jusqu'au rapport du bailleur.",
              "PEST AI OS is the digital registry and monitoring system for agricultural organisations: every farmer, every plot, every harvest, from the field to the donor report.",
            )}
          </p>
        </Reveal>

        <div className="mt-16 space-y-20 md:mt-24 md:space-y-28">
          {STEPS.map((s, i) => (
            <div
              key={s.id}
              className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:gap-16"
            >
              <Reveal className={i % 2 ? "lg:order-2" : ""}>
                <p className="text-sm font-semibold text-leaf">
                  {i + 1} · {t(s.kicker)}
                </p>
                <h3 className="mt-3 text-3xl leading-tight md:text-4xl">{t(s.title)}</h3>
                <p className="mt-5 text-lg leading-relaxed text-ink-soft">{t(s.text)}</p>
                <Link
                  to={lp(s.link.to)}
                  className="mt-7 inline-flex items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline"
                >
                  {t(s.link.label)}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Reveal>
              <Reveal delay={120} className={i % 2 ? "lg:order-1" : ""}>
                {s.visual}
              </Reveal>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
