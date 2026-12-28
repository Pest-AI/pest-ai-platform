import { cn } from "@/lib/utils";
import { media } from "./media";
import { useDict } from "@/i18n";

/** Textes des preuves en anglais (annotations et descriptions des images). */
export const PROOF_EN: Record<string, string> = {
  AgroID: "AgroID",
  "Récoltes pesées": "Weighed harvests",
  "Cible atteinte": "Target reached",
  "Registre des parcelles d'une coopérative dans PEST AI OS : AgroID, parcelle, exploitant, surface et statut":
    "A cooperative's plot register in PEST AI OS: AgroID, plot, farmer, area and status",
  "Production de riz d'une coopérative dans PEST AI OS : 226,4 tonnes déjà récoltées sur 36 cycles terminés":
    "A cooperative's rice production in PEST AI OS: 226.4 tonnes already harvested over 36 completed cycles",
  "Cadre de résultats d'un programme dans PEST AI OS : valeur de départ, cible, réalisé et progression de chaque indicateur":
    "A programme's results framework in PEST AI OS: baseline, target, actual and progress of each indicator",
  "Vue d'un programme dans PEST AI OS : 40 producteurs dont 42 % de femmes, 40 parcelles AgroID, 26 visites en 30 jours":
    "A programme view in PEST AI OS: 40 farmers including 42% women, 40 AgroID plots, 26 visits in 30 days",
  "Rapport bailleur figé dans PEST AI OS : résumé et tableau des indicateurs avec départ, cible, résultat et état":
    "A locked donor report in PEST AI OS: summary and indicator table with baseline, target, result and status",
  "Accueil de l'application terrain de PEST AI : producteurs, parcelles, diagnostic, enrôlement, visite":
    "Home screen of the PEST AI field app: farmers, plots, diagnosis, enrolment, visit",
};

export type Callout = {
  /** Position de la pastille, en % de la largeur et de la hauteur de l'image. */
  x: number;
  y: number;
  label: string;
  /** Ancien réglage (étiquette à gauche ou à droite), sans effet : les étiquettes sont sous l'image. */
  side?: "left" | "right";
};

/**
 * Preuve visuelle d'un bénéfice : un extrait recadré d'un vrai écran de PEST AI OS
 * (espace de démonstration), avec une ou deux annotations qui disent quoi regarder.
 */
export function ProofShot({
  image,
  width,
  height,
  alt,
  callouts = [],
  caption,
  className,
}: {
  image: string;
  width: number;
  height: number;
  alt: string;
  callouts?: Callout[];
  caption?: string;
  className?: string;
}) {
  const L = useDict(PROOF_EN);
  return (
    <figure className={cn("relative", className)}>
      <div className="relative overflow-hidden rounded-[1.25rem] bg-paper shadow-soft ring-1 ring-border">
        <img
          src={media(image)}
          alt={L(alt)}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
        {callouts.map((c, i) => (
          <span
            key={c.label}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${c.x}%`, top: `${c.y}%` }}
            aria-hidden
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-sun/50" />
            <span className="relative grid size-7 place-items-center rounded-full border-[3px] border-paper bg-sun text-xs font-bold text-sun-foreground shadow-soft">
              {i + 1}
            </span>
          </span>
        ))}
      </div>
      {callouts.length || caption ? (
        <figcaption className="mt-4 space-y-2 text-sm leading-relaxed text-ink-soft">
          {callouts.length ? (
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {callouts.map((c, i) => (
                <li key={c.label} className="flex items-center gap-2 font-semibold text-forest">
                  <span className="grid size-5 place-items-center rounded-full bg-sun text-[0.7rem] font-bold text-sun-foreground">
                    {i + 1}
                  </span>
                  {L(c.label)}
                </li>
              ))}
            </ul>
          ) : null}
          {caption ? <p>{caption}</p> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

/** Les mêmes preuves partout sur le site (dimensions réelles des fichiers de public/produit). */
export const PROOFS = {
  registre: {
    image: "preuve-registre.webp",
    width: 1800,
    height: 498,
    alt: "Registre des parcelles d'une coopérative dans PEST AI OS : AgroID, parcelle, exploitant, surface et statut",
  },
  production: {
    image: "preuve-production.webp",
    width: 752,
    height: 356,
    alt: "Production de riz d'une coopérative dans PEST AI OS : 226,4 tonnes déjà récoltées sur 36 cycles terminés",
  },
  cadre: {
    image: "preuve-cadre.webp",
    width: 1800,
    height: 752,
    alt: "Cadre de résultats d'un programme dans PEST AI OS : valeur de départ, cible, réalisé et progression de chaque indicateur",
  },
  programme: {
    image: "preuve-programme.webp",
    width: 1800,
    height: 213,
    alt: "Vue d'un programme dans PEST AI OS : 40 producteurs dont 42 % de femmes, 40 parcelles AgroID, 26 visites en 30 jours",
  },
  rapport: {
    image: "preuve-rapport.webp",
    width: 1752,
    height: 1230,
    alt: "Rapport bailleur figé dans PEST AI OS : résumé et tableau des indicateurs avec départ, cible, résultat et état",
  },
} as const;
