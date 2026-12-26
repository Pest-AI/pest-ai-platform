import { BookOpen, ChevronDown, ClipboardCheck, ScanSearch, ShieldCheck, Sprout, Users,  PenLine, UserCheck, Waves, Palmtree, Layers, Filter, FileSearch } from "lucide-react";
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

        {/* Ici : piste horizontale de l'étape 1 (visible uniquement sur xl+) */}
        <div className="relative mt-6 hidden xl:block" aria-hidden>
          <div className="mx-[12.5%] h-[2px] bg-line" />
          <div className="pointer-events-none absolute inset-x-0 top-1/2 grid -translate-y-1/2 grid-cols-4">
            <span className="mx-auto size-3.5 rounded-full bg-forest ring-4 ring-canvas" />
            <span className="mx-auto size-3.5 rounded-full bg-gold ring-4 ring-canvas" />
            <span className="mx-auto size-3.5 rounded-full bg-leaf ring-4 ring-canvas" />
            <span className="mx-auto size-3.5 rounded-full bg-deep ring-4 ring-canvas" />
          </div>
        </div>

        <div className="mt-4 mb-9 grid gap-x-4 gap-y-6 grid-cols-1 items-stretch md:grid-cols-2 xl:grid-cols-4">
          <Point Icon={Sprout} title="Ce qu'elle contient" tone="forest">
            Les ravageurs, maladies, carences et stress du milieu (sel, eau), avec pour chaque culture : les symptômes par partie de
            la plante et les confusions possibles ; pour chaque zone : la présence, l&apos;importance, les saisons et mois à risque ;
            pour chaque niveau de gravité : la conduite à tenir, le biologique d&apos;abord.
          </Point>
          <Point Icon={ScanSearch} title="Diagnostic" tone="gold">
            Devant une observation, l&apos;IA ne propose que des problèmes <strong>validés</strong>, présents dans la zone de la
            parcelle et plausibles à cette saison et à ce stade. Les confusions indiquent quoi vérifier au champ. Un agronome
            confirme ou corrige toujours avant que le producteur ne voie le résultat.
          </Point>
          <Point Icon={ClipboardCheck} title="Recommandations" tone="leaf">
            Elles viennent des conduites à tenir validées, jamais d&apos;une invention du modèle. Le produit commercial sera choisi
            dans le catalogue des produits homologués, avec sa dose, son délai avant récolte et les protections obligatoires.
          </Point>
          <Point Icon={ShieldCheck} title="Validation" tone="deep">
            Chaque élément est <strong>à valider</strong>, <strong>validé</strong> (on garde qui et quand) ou{" "}
            <strong>retiré</strong>. Modifier un élément validé le repasse à valider. Rien ne se supprime et chaque changement
            reste dans l&apos;historique de la fiche.
          </Point>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 2xl:grid-cols-2">
          <div className="min-w-0 rounded-2xl bg-surface p-4 sm:p-5">
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-deep">
              <Users className="size-4 shrink-0 text-forest" aria-hidden /> Qui fait quoi
            </h3>
            <span className="mt-1.5 block h-0.5 w-8 rounded-full bg-forest" aria-hidden />

            <ul className="mt-4 divide-y divide-forest/15">
              <RoleRow
                Icon={PenLine}
                title="Agronomes et administration PEST AI"
                desc="Ajoutent, corrigent, valident et retirent."
                badge="Modifie et valide"
                badgeClass="bg-deep text-canvas"
              />
              <RoleRow
                Icon={Users}
                title="Agronomes des coopératives"
                desc="Consultent la base."
                badge="Consulte"
                badgeClass="bg-gold text-deep"
              />
              <RoleRow
                Icon={UserCheck}
                title="Agents terrain et producteurs"
                desc="Ne la voient pas directement ; ils reçoivent les diagnostics et recommandations validés."
                badge="Reçoit les résultats"
                badgeClass="bg-forest text-canvas"
              />
            </ul>
          </div>

          <div className="min-w-0 space-y-5 rounded-2xl bg-forest/5 p-4 sm:p-5">
           
            <div>
              <h3 className="text-[15px] font-bold text-deep">Où en est la base</h3>
              <span className="mt-1.5 block h-0.5 w-8 rounded-full bg-forest" aria-hidden />
              
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <BaseStatusCard
                  Icon={Waves}
                  badge="À valider"
                  badgeClass="bg-deep text-canvas"
                  title="Vallée du Fleuve"
                  desc="Base initiale VFS v3 (riz, maïs, oignon, tomate, sorgho), complétée pour le piment et les problèmes non parasitaires."
                />
                <BaseStatusCard
                  Icon={Palmtree}
                  badge="À constituer"
                  badgeClass="bg-gold text-deep"
                  title="Niayes"
                  desc="À constituer avec le responsable de la zone."
                />
                <BaseStatusCard
                  Icon={Layers}
                  badge="À venir"
                  badgeClass="border border-forest/25 bg-canvas text-ink/80"
                  title="Produits homologués"
                  desc="Catalogue à venir ; les options chimiques indiquent pour l'instant la matière active."
                />
              </div>
            </div>

            <div>
              <p className="text-[14px] font-bold text-deep">Par où commencer</p>
              <span className="mt-1.5 block h-0.5 w-6 rounded-full bg-forest" aria-hidden />

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StartStep num={1} Icon={Sprout} label="Choisir une culture" tone="bg-deep text-canvas" />
                <StartStep num={2} Icon={Filter} label="Filtrer « À valider »" tone="bg-gold text-deep" />
                <StartStep num={3} Icon={FileSearch} label="Relire chaque fiche" tone="bg-leaf text-canvas" />
                <StartStep num={4} Icon={ShieldCheck} label="Valider ou corriger" tone="bg-forest text-canvas" />
              </div>
            </div>

          </div>
        </div>
      </div>
    </details>
  );
}

type PointTone = "forest" | "gold" | "leaf" | "deep";

// Association explicite des classes pour que Tailwind conserve chaque variante de couleur
const POINT_TONE_CLASSES: Record<PointTone, string> = {
  forest: "bg-forest text-canvas",
  gold: "bg-gold text-deep",
  leaf: "bg-leaf text-canvas",
  deep: "bg-deep text-gold",
};

function Point({ Icon, title, tone="forest", children }: { Icon: typeof BookOpen; title: string; tone?: PointTone, children: React.ReactNode }) {
  
  // Sécurise l'accès au dictionnaire en garantissant un type `PointTone` explicite
  const toneClass = POINT_TONE_CLASSES[tone] ?? POINT_TONE_CLASSES.forest;

  return (
    // `relative flex h-full min-w-0 flex-col` : garde toutes les cartes alignées et évite le débordement à 387px
    <div className="relative flex h-full min-w-0 flex-col rounded-xl bg-surface p-4 pt-4 pb-9 text-center">
      <p className="break-words text-ink text-[14px] font-bold">
        <Icon className="size-4 text-forest" aria-hidden /> {title}
      </p>
      <p className="mt-2 text-[13.5px] leading-6 break-words text-ink/90">{children}</p>
      {/* Badge circulaire chevauchant le bas de la carte, aligné avec les couleurs de l'étape 1 */}
      <span
        className={`absolute -bottom-5 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full ring-4 ring-canvas ${toneClass}`}
        aria-hidden
      >
        <Icon className="size-4" />
      </span>
    </div>
  );
}

function RoleRow({
  Icon,
  title,
  desc,
  badge,
  badgeClass,
}: {
  Icon: typeof Users;
  title: string;
  desc: string;
  badge: string;
  badgeClass: string;
}) {
  return (
    <li className="flex flex-col items-start gap-2.5 py-3.5 first:pt-0 last:pb-0 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-canvas ring-1 ring-forest/20"
          aria-hidden
        >
          <Icon className="size-4 text-forest" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold break-words text-ink">{title}</p>
          <p className="mt-0.5 text-[13px] leading-5 break-words text-ink/80">{desc}</p>
        </div>
      </div>
      <span className={`w-fit shrink-0 rounded-full px-3 py-1 text-[11.5px] font-medium ${badgeClass}`}>
        {badge}
      </span>
    </li>
  );
}

function BaseStatusCard({
  Icon,
  badge,
  badgeClass,
  title,
  desc,
}: {
  Icon: typeof Waves;
  badge: string;
  badgeClass: string;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex min-w-0 flex-col items-start rounded-xl bg-canvas p-3.5">
      <Icon className="size-5 shrink-0 text-forest" aria-hidden />
      <span className={`mt-2.5 w-fit rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeClass}`}>
        {badge}
      </span>
      <p className="mt-2 text-[13px] font-semibold break-words text-ink">{title}</p>
      <p className="mt-1 text-[12px] leading-5 break-words text-ink/75">{desc}</p>
    </div>
  );
}

function StartStep({
  num,
  Icon,
  label,
  tone,
}: {
  num: number;
  Icon: typeof Sprout;
  label: string;
  tone: string;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <span className={`grid size-6 place-items-center rounded-full text-[12px] font-bold ${tone}`}>
        {num}
      </span>
      <Icon className="mt-2 size-4 text-forest" aria-hidden />
      <p className="mt-1 text-[12px] leading-4 break-words text-ink/85">{label}</p>
    </div>
  );
}
