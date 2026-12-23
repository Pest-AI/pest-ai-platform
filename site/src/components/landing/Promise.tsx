import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ProductionProof, RapportProof, RegistreProof } from "@/components/clients/visuals";
import { Eyebrow, Reveal } from "./shared";

const STEPS = [
  {
    id: "savoir",
    kicker: "Savoir",
    title: "Qui produit quoi, où, et sur combien d'hectares.",
    text: "Chaque membre est enregistré une seule fois. Chaque parcelle est mesurée au GPS et reçoit un AgroID permanent. La coopérative a enfin un registre fiable.",
    visual: <RegistreProof />,
    link: { to: "/cooperatives" as const, label: "Pour les coopératives" },
  },
  {
    id: "suivre",
    kicker: "Suivre",
    title: "La campagne, au fil des jours, jusqu'à la récolte.",
    text: "Les agents planifient leurs visites, signalent les problèmes au champ et pèsent les récoltes. La production attendue et récoltée se met à jour toute seule.",
    visual: <ProductionProof />,
    link: { to: "/cooperatives" as const, label: "Voir le suivi de campagne" },
  },
  {
    id: "prouver",
    kicker: "Prouver",
    title: "Des chiffres que le bailleur, l'acheteur ou la banque peuvent vérifier.",
    text: "Les indicateurs des programmes se calculent depuis le terrain. Le rapport bailleur se fige et se télécharge en PDF ou en Excel, sans enquête de plus.",
    visual: <RapportProof />,
    link: { to: "/ong" as const, label: "Pour les ONG et programmes" },
  },
];

/** Accueil : ce que PEST AI change, en trois temps, chacun avec sa preuve (lot Site 3b). */
export function Promise() {
  return (
    <section id="os" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Ce que PEST AI change</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">Savoir. Suivre. Prouver.</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            PEST AI OS est le registre et le suivi numériques des organisations agricoles : chaque
            producteur, chaque parcelle, chaque récolte, du champ jusqu'au rapport du bailleur.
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
                  {i + 1} · {s.kicker}
                </p>
                <h3 className="mt-3 text-3xl leading-tight md:text-4xl">{s.title}</h3>
                <p className="mt-5 text-lg leading-relaxed text-ink-soft">{s.text}</p>
                <Link
                  to={s.link.to}
                  className="mt-7 inline-flex items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline"
                >
                  {s.link.label}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Reveal>
              <Reveal delay={120} className={i % 2 ? "lg:order-1" : ""}>
                {s.visual}
              </Reveal>
            </div>
          ))}
        </div>
        <p className="mt-16 text-center text-sm text-ink-soft">
          Écrans réels de PEST AI OS, espace de démonstration : noms et chiffres fictifs.
        </p>
      </div>
    </section>
  );
}
