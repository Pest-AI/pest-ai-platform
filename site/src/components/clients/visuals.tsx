import { PhoneFrame, media } from "@/components/produit/media";
import { PROOFS, ProofShot } from "@/components/produit/Proof";
import { useI18n } from "@/i18n";

/** Visuels des pages clients : chacun prouve un seul bénéfice (lot Site 3b). */

export function ProductionProof() {
  const { tr } = useI18n();
  return (
    <ProofShot
      {...PROOFS.production}
      callouts={[{ x: 46, y: 37, label: tr("226 t déjà récoltées", "226 t already harvested") }]}
      caption={tr(
        "La production de la campagne, mise à jour à chaque récolte pesée par les agents.",
        "The season's production, updated each time agents weigh a harvest.",
      )}
    />
  );
}

export function RegistreProof() {
  const { tr } = useI18n();
  return (
    <ProofShot
      {...PROOFS.registre}
      callouts={[
        { x: 12, y: 21, label: tr("Un AgroID par parcelle", "One AgroID per plot") },
        { x: 72, y: 56, label: tr("Surface mesurée au GPS", "GPS-measured area"), side: "left" },
      ]}
      caption={tr(
        "Chaque parcelle de la coopérative : son identifiant, son exploitant, sa surface mesurée.",
        "Every plot in the cooperative: its identifier, its farmer, its measured area.",
      )}
    />
  );
}

export function CadreProof() {
  const { tr } = useI18n();
  return (
    <ProofShot
      {...PROOFS.cadre}
      callouts={[
        {
          x: 41,
          y: 24,
          label: tr("Calculé depuis le terrain", "Calculated from the field"),
          side: "left",
        },
        { x: 70, y: 63, label: tr("Cible atteinte", "Target reached"), side: "left" },
      ]}
      caption={tr(
        "Le cadre de résultats : départ, cible et réalisé. PEST AI calcule les indicateurs qui viennent du terrain ; l'ONG déclare les autres, pièces à l'appui.",
        "The results framework: baseline, target and actual. PEST AI calculates the indicators that come from the field; the NGO reports the others, with supporting evidence.",
      )}
    />
  );
}

export function ProgrammeProof() {
  const { tr } = useI18n();
  return (
    <ProofShot
      {...PROOFS.programme}
      callouts={[{ x: 27, y: 50, label: tr("42 % de femmes", "42% women") }]}
      caption={tr(
        "Un programme vu d'un coup d'œil : producteurs, femmes, parcelles identifiées, visites des 30 derniers jours.",
        "A programme at a glance: farmers, women, identified plots, visits in the last 30 days.",
      )}
    />
  );
}

export function RapportProof() {
  const { tr } = useI18n();
  return (
    <ProofShot
      {...PROOFS.rapport}
      callouts={[{ x: 91, y: 71, label: tr("Chiffres figés", "Locked figures"), side: "left" }]}
      caption={tr(
        "Le rapport bailleur : résumé, indicateurs, commentaires. Figé, il ne change plus ; il se télécharge en PDF et en Excel.",
        "The donor report: summary, indicators, comments. Once locked it no longer changes; it downloads as PDF and Excel.",
      )}
    />
  );
}

/** Deux écrans de l'application terrain, côte à côte. */
export function FieldPhones() {
  const { tr } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-4 rounded-[1.75rem] bg-mist p-6 md:gap-6 md:p-10">
      <figure>
        <PhoneFrame>
          <img
            src={media("terrain-agenda.webp")}
            alt={tr(
              "Agenda de l'agent terrain dans l'application PEST AI : visites prévues du jour",
              "Field agent's schedule in the PEST AI app: today's planned visits",
            )}
            width={780}
            height={1688}
            loading="lazy"
            className="block h-auto w-full"
          />
        </PhoneFrame>
        <figcaption className="mt-3 text-center text-sm text-ink-soft">
          {tr("Les visites du jour", "Today's visits")}
        </figcaption>
      </figure>
      <figure className="mt-10">
        <PhoneFrame>
          <img
            src={media("terrain-producteur.webp")}
            alt={tr(
              "Fiche d'un producteur dans l'application terrain : parcelles, surface, compte et accords",
              "A farmer's profile in the field app: plots, area, account and consents",
            )}
            width={780}
            height={1688}
            loading="lazy"
            className="block h-auto w-full"
          />
        </PhoneFrame>
        <figcaption className="mt-3 text-center text-sm text-ink-soft">
          {tr("La fiche du producteur, au champ", "The farmer profile, in the field")}
        </figcaption>
      </figure>
    </div>
  );
}
