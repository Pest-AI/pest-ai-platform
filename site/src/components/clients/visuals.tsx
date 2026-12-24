import { PhoneFrame, media } from "@/components/produit/media";
import { PROOFS, ProofShot } from "@/components/produit/Proof";

/** Visuels des pages clients : chacun prouve un seul bénéfice (lot Site 3b). */

export function ProductionProof() {
  return (
    <ProofShot
      {...PROOFS.production}
      callouts={[{ x: 46, y: 37, label: "226 t déjà récoltées" }]}
      caption="La production de la campagne, mise à jour à chaque récolte pesée par les agents."
    />
  );
}

export function RegistreProof() {
  return (
    <ProofShot
      {...PROOFS.registre}
      callouts={[
        { x: 12, y: 21, label: "Un AgroID par parcelle" },
        { x: 72, y: 56, label: "Surface mesurée au GPS", side: "left" },
      ]}
      caption="Chaque parcelle de la coopérative : son identifiant, son exploitant, sa surface mesurée."
    />
  );
}

export function CadreProof() {
  return (
    <ProofShot
      {...PROOFS.cadre}
      callouts={[
        { x: 41, y: 24, label: "Calculé depuis le terrain", side: "left" },
        { x: 70, y: 63, label: "Cible atteinte", side: "left" },
      ]}
      caption="Le cadre de résultats : départ, cible et réalisé. PEST AI calcule les indicateurs qui viennent du terrain ; l'ONG déclare les autres, pièces à l'appui."
    />
  );
}

export function ProgrammeProof() {
  return (
    <ProofShot
      {...PROOFS.programme}
      callouts={[{ x: 27, y: 50, label: "42 % de femmes" }]}
      caption="Un programme vu d'un coup d'œil : producteurs, femmes, parcelles identifiées, visites des 30 derniers jours."
    />
  );
}

export function RapportProof() {
  return (
    <ProofShot
      {...PROOFS.rapport}
      callouts={[{ x: 91, y: 71, label: "Chiffres figés", side: "left" }]}
      caption="Le rapport bailleur : résumé, indicateurs, commentaires. Figé, il ne change plus ; il se télécharge en PDF et en Excel."
    />
  );
}

/** Deux écrans de l'application terrain, côte à côte. */
export function FieldPhones() {
  return (
    <div className="grid grid-cols-2 gap-4 rounded-[1.75rem] bg-mist p-6 md:gap-6 md:p-10">
      <figure>
        <PhoneFrame>
          <img
            src={media("terrain-agenda.webp")}
            alt="Agenda de l'agent terrain dans l'application PEST AI : visites prévues du jour"
            width={780}
            height={1688}
            loading="lazy"
            className="block h-auto w-full"
          />
        </PhoneFrame>
        <figcaption className="mt-3 text-center text-sm text-ink-soft">
          Les visites du jour
        </figcaption>
      </figure>
      <figure className="mt-10">
        <PhoneFrame>
          <img
            src={media("terrain-producteur.webp")}
            alt="Fiche d'un producteur dans l'application terrain : parcelles, surface, compte et accords"
            width={780}
            height={1688}
            loading="lazy"
            className="block h-auto w-full"
          />
        </PhoneFrame>
        <figcaption className="mt-3 text-center text-sm text-ink-soft">
          La fiche du producteur, au champ
        </figcaption>
      </figure>
    </div>
  );
}
