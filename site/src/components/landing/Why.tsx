import { Check, Minus } from "lucide-react";
import { Eyebrow, Reveal } from "./shared";
import { bi, useI18n, type Tx } from "@/i18n";

const ROWS: { topic: Tx; usual: Tx; pest: Tx }[] = [
  {
    topic: bi("La parcelle", "The plot"),
    usual: bi(
      "Des listes sur papier ou sur Excel, des noms qui changent d'une campagne à l'autre.",
      "Lists on paper or in Excel, with names that change from one season to the next.",
    ),
    pest: bi(
      "Un AgroID permanent, relevé au GPS et contrôlé, qui reste le même quand l'exploitant change.",
      "A permanent AgroID, GPS-recorded and checked, that stays the same when the farmer changes.",
    ),
  },
  {
    topic: bi("Le diagnostic", "Diagnosis"),
    usual: bi(
      "Des applis photo qui renvoient une réponse brute de l'IA, sans suivi.",
      "Photo apps that return a raw AI answer, with no follow-up.",
    ),
    pest: bi(
      "L'IA propose selon la zone et la culture, un agronome valide, le traitement est suivi jusqu'au bout.",
      "The AI suggests based on area and crop, an agronomist validates, and the treatment is followed through.",
    ),
  },
  {
    topic: bi("Le terrain", "The field"),
    usual: bi(
      "Des outils qui exigent du réseau, un smartphone et un mot de passe.",
      "Tools that require network coverage, a smartphone and a password.",
    ),
    pest: bi(
      "Saisie hors ligne, connexion par code PIN, alertes par SMS pour ceux qui n'ont pas de smartphone.",
      "Offline data entry, PIN login, SMS alerts for those without a smartphone.",
    ),
  },
  {
    topic: bi("Le savoir agricole", "Agricultural knowledge"),
    usual: bi(
      "Des modèles et des conseils pensés pour d'autres régions.",
      "Models and advice designed for other regions.",
    ),
    pest: bi(
      "Des seuils de sol et une base de connaissances construits pour les zones du Sénégal, validés par nos agronomes.",
      "Soil thresholds and a knowledge base built for Senegal's farming areas, validated by our agronomists.",
    ),
  },
  {
    topic: bi("Le rapport", "Reporting"),
    usual: bi(
      "Des chiffres ressaisis à la main, difficiles à défendre.",
      "Figures re-typed by hand, hard to defend.",
    ),
    pest: bi(
      "Des indicateurs calculés depuis le terrain, un rapport figé, chaque chiffre traçable.",
      "Indicators calculated from field data, a locked report, every figure traceable.",
    ),
  },
  {
    topic: bi("Le financement", "Financing"),
    usual: bi(
      "Des producteurs invisibles pour les banques et les assureurs.",
      "Farmers who are invisible to banks and insurers.",
    ),
    pest: bi(
      "Un score SFA expliqué, partagé avec l'accord du producteur.",
      "An explained SFA score, shared with the farmer's consent.",
    ),
  },
];

/** Accueil : pourquoi PEST AI plutôt qu'un outil de plus (lot Site 3c). */
export function Why() {
  const { tr, t } = useI18n();
  return (
    <section id="pourquoi" className="scroll-mt-24 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
          <div>
            <Eyebrow>{tr("Pourquoi PEST AI", "Why PEST AI")}</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
              {tr(
                "Les outils actuels traitent un morceau du problème. PEST AI relie tout.",
                "Today's tools each handle one piece of the problem. PEST AI connects it all.",
              )}
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-ink-soft">
            {tr(
              "Un seul système, du champ jusqu'à la décision : la même donnée sert le producteur, la coopérative, l'ONG, l'institution et le financeur. Elle est saisie une fois, vérifiée, et chacun n'en voit que ce qu'il est autorisé à voir.",
              "One system, from the field to the decision: the same data serves the farmer, the cooperative, the NGO, the institution and the funder. It is entered once, checked, and everyone only sees what they are allowed to see.",
            )}
          </p>
        </Reveal>

        <div className="mt-12 overflow-hidden rounded-[1.75rem] ring-1 ring-border">
          <div className="hidden grid-cols-[12rem_1fr_1fr] bg-mist text-sm font-semibold md:grid">
            <span className="px-6 py-4 text-ink-soft" />
            <span className="px-6 py-4 text-ink-soft">
              {tr("Ce qu'on trouve aujourd'hui", "What exists today")}
            </span>
            <span className="bg-forest px-6 py-4 text-sun">
              {tr("Avec PEST AI", "With PEST AI")}
            </span>
          </div>
          {ROWS.map((r, i) => (
            <Reveal
              key={t(r.topic)}
              delay={i * 60}
              className="grid border-t border-border first:border-t-0 md:grid-cols-[14rem_1fr_1fr] md:first:border-t"
            >
              <p className="px-6 pt-6 font-display text-xl text-forest md:py-6">{t(r.topic)}</p>
              <p className="flex gap-3 px-6 py-3 leading-relaxed text-ink-soft md:py-6">
                <Minus className="mt-1 size-4 shrink-0" aria-hidden />
                <span>
                  <span className="sr-only">{tr("Aujourd'hui : ", "Today: ")}</span>
                  {t(r.usual)}
                </span>
              </p>
              <p className="flex gap-3 bg-forest px-6 py-5 leading-relaxed text-on-dark md:py-6">
                <Check className="mt-1 size-4 shrink-0 text-sun" aria-hidden />
                <span>
                  <span className="sr-only">{tr("Avec PEST AI : ", "With PEST AI: ")}</span>
                  {t(r.pest)}
                </span>
              </p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
