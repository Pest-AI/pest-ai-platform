import { Check, Minus } from "lucide-react";
import { Eyebrow, Reveal } from "./shared";

const ROWS: { topic: string; usual: string; pest: string }[] = [
  {
    topic: "La parcelle",
    usual: "Des listes sur papier ou sur Excel, des noms qui changent d'une campagne à l'autre.",
    pest: "Un AgroID permanent, relevé au GPS et contrôlé, qui reste le même quand l'exploitant change.",
  },
  {
    topic: "Le diagnostic",
    usual: "Des applis photo qui renvoient une réponse brute de l'IA, sans suivi.",
    pest: "L'IA propose selon la zone et la culture, un agronome valide, le traitement est suivi jusqu'au bout.",
  },
  {
    topic: "Le terrain",
    usual: "Des outils qui exigent du réseau, un smartphone et un mot de passe.",
    pest: "Saisie hors ligne, connexion par code PIN, alertes par SMS pour ceux qui n'ont pas de smartphone.",
  },
  {
    topic: "Le savoir agricole",
    usual: "Des modèles et des conseils pensés pour d'autres régions.",
    pest: "Des seuils de sol et une base de connaissances construits pour les zones du Sénégal, validés par nos agronomes.",
  },
  {
    topic: "Le rapport",
    usual: "Des chiffres ressaisis à la main, difficiles à défendre.",
    pest: "Des indicateurs calculés depuis le terrain, un rapport figé, chaque chiffre traçable.",
  },
  {
    topic: "Le financement",
    usual: "Des producteurs invisibles pour les banques et les assureurs.",
    pest: "Un score SFA expliqué, partagé avec l'accord du producteur.",
  },
];

/** Accueil : pourquoi PEST AI plutôt qu'un outil de plus (lot Site 3c). */
export function Why() {
  return (
    <section id="pourquoi" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
          <div>
            <Eyebrow>Pourquoi PEST AI</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
              Les outils actuels traitent un morceau du problème. PEST AI relie tout.
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink-soft">
            Un seul système, du champ jusqu'à la décision : la même donnée sert le producteur, la
            coopérative, l'ONG, l'institution et le financeur. Elle est saisie une fois, vérifiée,
            et chacun n'en voit que ce qu'il est autorisé à voir.
          </p>
        </Reveal>

        <div className="mt-12 overflow-hidden rounded-[1.75rem] ring-1 ring-border">
          <div className="hidden grid-cols-[12rem_1fr_1fr] bg-mist text-sm font-semibold md:grid">
            <span className="px-6 py-4 text-ink-soft" />
            <span className="px-6 py-4 text-ink-soft">Ce qu'on trouve aujourd'hui</span>
            <span className="bg-forest px-6 py-4 text-sun">Avec PEST AI</span>
          </div>
          {ROWS.map((r, i) => (
            <Reveal
              key={r.topic}
              delay={i * 60}
              className="grid border-t border-border first:border-t-0 md:grid-cols-[14rem_1fr_1fr] md:first:border-t"
            >
              <p className="px-6 pt-6 font-display text-xl text-forest md:py-6">{r.topic}</p>
              <p className="flex gap-3 px-6 py-3 leading-relaxed text-ink-soft md:py-6">
                <Minus className="mt-1 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="sr-only">Aujourd'hui : </span>
                  {r.usual}
                </span>
              </p>
              <p className="flex gap-3 bg-forest px-6 py-5 leading-relaxed text-on-dark md:py-6">
                <Check className="mt-1 size-4 shrink-0 text-sun" aria-hidden />
                <span>
                  <span className="sr-only">Avec PEST AI : </span>
                  {r.pest}
                </span>
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
