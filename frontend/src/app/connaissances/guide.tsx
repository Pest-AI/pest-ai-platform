import { BookOpen, ChevronDown, ClipboardCheck, ScanSearch, ShieldCheck, Sprout, Users } from "lucide-react";
import type * as React from "react";

/**
 * Explication de la base de connaissances, en tête de page : ce qu'elle contient, à quoi elle
 * sert (diagnostic, recommandations), comment elle se tient (validation D-24), qui fait quoi.
 * Dépliée tant qu'aucun problème n'est validé, repliable ensuite.
 */
export function KnowledgeGuide({ open }: { open: boolean }) {
  return (
    <details open={open} className="group mt-6 rounded-2xl bg-canvas shadow-card [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 focus-visible:outline-2 focus-visible:outline-gold">
        <span className="grid size-9 place-items-center rounded-xl bg-deep text-gold">
          <BookOpen className="size-[18px]" aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block text-[15.5px] font-bold">Comment fonctionne la base de connaissances</span>
          <span className="block text-[13px] text-muted">Ce qu&apos;elle contient, à quoi elle sert, comment on la tient à jour.</span>
        </span>
        <ChevronDown className="size-5 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>

      <div className="border-t border-line px-5 pt-5 pb-6">
        <p className="max-w-3xl text-[14.5px] leading-6">
          C&apos;est le savoir agronomique de PEST AI, mis sous une forme que la plateforme peut utiliser. Pour chaque problème de
          santé des cultures, elle dit comment le reconnaître, où et quand il sévit, et que faire. Le diagnostic et les
          recommandations s&apos;appuient dessus : sans elle, l&apos;IA raisonnerait comme un modèle généraliste, sans tenir compte
          de la Vallée ou des Niayes.
        </p>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Point Icon={Sprout} title="Ce qu'elle contient">
            Les ravageurs, maladies, carences et stress du milieu (sel, eau), avec pour chaque culture : les symptômes par partie de
            la plante et les confusions possibles ; pour chaque zone : la présence, l&apos;importance, les saisons et mois à risque ;
            pour chaque niveau de gravité : la conduite à tenir, le biologique d&apos;abord.
          </Point>
          <Point Icon={ScanSearch} title="Diagnostic">
            Devant une observation, l&apos;IA ne propose que des problèmes <strong>validés</strong>, présents dans la zone de la
            parcelle et plausibles à cette saison et à ce stade. Les confusions indiquent quoi vérifier au champ. Un agronome
            confirme ou corrige toujours avant que le producteur ne voie le résultat.
          </Point>
          <Point Icon={ClipboardCheck} title="Recommandations">
            Elles viennent des conduites à tenir validées, jamais d&apos;une invention du modèle. Le produit commercial sera choisi
            dans le catalogue des produits homologués, avec sa dose, son délai avant récolte et les protections obligatoires.
          </Point>
          <Point Icon={ShieldCheck} title="Validation">
            Chaque élément est <strong>à valider</strong>, <strong>validé</strong> (on garde qui et quand) ou{" "}
            <strong>retiré</strong>. Modifier un élément validé le repasse à valider. Rien ne se supprime et chaque changement
            reste dans l&apos;historique de la fiche.
          </Point>
        </div>

        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          <div className="rounded-xl bg-surface p-4">
            <p className="flex items-center gap-2 text-[14px] font-bold">
              <Users className="size-4 text-forest" aria-hidden /> Qui fait quoi
            </p>
            <ul className="mt-2 space-y-1.5 text-[14px] leading-6">
              <li>
                <strong>Agronomes et administration PEST AI</strong> : ajoutent, corrigent, valident et retirent.
              </li>
              <li>
                <strong>Agronomes des coopératives</strong> : consultent la base.
              </li>
              <li>
                <strong>Agents terrain et producteurs</strong> : ne la voient pas directement ; ils reçoivent les diagnostics et
                recommandations validés.
              </li>
            </ul>
          </div>
          <div className="rounded-xl bg-surface p-4">
            <p className="text-[14px] font-bold">Où en est la base</p>
            <ul className="mt-2 space-y-1.5 text-[14px] leading-6">
              <li>
                <strong>Vallée du Fleuve</strong> : base initiale issue du fichier PEST AI VFS v3 (riz, maïs, oignon, tomate, sorgho),
                complétée pour le piment et les problèmes non parasitaires. Tout est à valider ; les espèces dont la présence locale
                est douteuse sont signalées.
              </li>
              <li>
                <strong>Niayes</strong> : à constituer avec le responsable de la zone.
              </li>
              <li>
                <strong>Produits homologués</strong> : catalogue à venir ; les options chimiques indiquent pour l&apos;instant la
                matière active.
              </li>
              <li>
                <strong>Par où commencer</strong> : choisir une culture, filtrer « Avec des éléments à valider », relire chaque
                fiche puis valider, corriger ou retirer.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </details>
  );
}

function Point({ Icon, title, children }: { Icon: typeof BookOpen; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-surface p-4">
      <p className="flex items-center gap-2 text-[14px] font-bold">
        <Icon className="size-4 text-forest" aria-hidden /> {title}
      </p>
      <p className="mt-2 text-[13.5px] leading-6">{children}</p>
    </div>
  );
}
