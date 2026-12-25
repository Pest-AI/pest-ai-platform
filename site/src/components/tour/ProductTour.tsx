import { lazy, Suspense, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Bell,
  Building2,
  Check,
  ChevronsUpDown,
  CloudRain,
  FileText,
  Gauge,
  House,
  Landmark,
  Map as MapIcon,
  MapPin,
  Package,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  Sprout,
  Store,
  Users,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CROP_COLOR, CROP_LABEL, FEATURED, PARCELS } from "./geo";

/**
 * Visite guidée de l'accueil (lot Site 3d) : une parcelle suivie du satellite jusqu'au financement,
 * dans une reproduction fidèle du Web OS (barre latérale, couleurs, police, carte), avec à côté
 * l'app de l'agent ou du producteur. Le visiteur avance en touchant l'élément cerclé d'or.
 * Fonctions réelles de PEST AI ; exploitants, chiffres et partenaires fictifs. Fond satellite réel.
 */

const SatMap = lazy(() => import("./SatMap").then((m) => ({ default: m.SatMap })));

type Go = () => void;
type Nav =
  "accueil" | "carte" | "campagne" | "parcelles" | "diagnostics" | "rapports" | "financement";

type Step = {
  /** Libellé court de la frise. */
  label: string;
  /** Titre de l'étape et consigne. */
  title: string;
  instruction: string;
  /** Ce que l'étape apporte, en une phrase. */
  benefit: string;
  nav: Nav;
  page: string;
  /** Qui tient le téléphone à cette étape. */
  phoneOwner: string;
  console: (go: Go) => ReactNode;
  phone: (go: Go) => ReactNode;
};

const NAV: { id: Nav; label: string; icon: LucideIcon }[] = [
  { id: "accueil", label: "Accueil", icon: House },
  { id: "carte", label: "Carte", icon: MapIcon },
  { id: "campagne", label: "Campagne", icon: Sprout },
  { id: "parcelles", label: "Parcelles et AgroID", icon: Users },
  { id: "diagnostics", label: "Diagnostics", icon: Sparkles },
  { id: "rapports", label: "Rapports", icon: FileText },
  { id: "financement", label: "Financement", icon: Landmark },
];

const OWNER = FEATURED?.owner ?? "Aminata Ndiaye";
const AGROID = FEATURED?.agroid ?? "PAI-SN-7K4M9X2Q";
const TOTAL_HA = PARCELS.reduce((s, p) => s + p.hectares, 0);
const fmt = (n: number, d = 1) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: d });

/* ------------------------------------------------------------------ */
/* Étapes                                                              */
/* ------------------------------------------------------------------ */

const STEPS: Step[] = [
  {
    label: "Carte",
    title: "Toutes les parcelles de la coopérative, sur le satellite",
    instruction: "Cliquez sur la parcelle cerclée d'or.",
    benefit:
      "Chaque parcelle relevée au GPS par les agents apparaît sur l'image satellite, colorée par culture.",
    nav: "carte",
    page: "Carte des parcelles",
    phoneOwner: "App de l'agent",
    console: (go) => (
      <MapScreen select={go}>
        <div className="absolute top-3 left-3 max-w-[15rem] rounded-2xl bg-white/95 p-3.5 shadow-lg">
          <p className="text-[13px] font-bold text-os-ink">Coopérative rizicole de Diamel</p>
          <p className="mt-0.5 text-[11px] text-os-muted">Hivernage 2026 · démonstration</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Kpi label="Parcelles" value={String(PARCELS.length)} />
            <Kpi label="Surface" value={`${fmt(TOTAL_HA)} ha`} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
            {(Object.keys(CROP_LABEL) as (keyof typeof CROP_LABEL)[]).map((c) => (
              <span key={c} className="flex items-center gap-1.5 text-[11px] text-os-muted">
                <span className="size-2.5 rounded-sm" style={{ background: CROP_COLOR[c] }} />
                {CROP_LABEL[c]}
              </span>
            ))}
          </div>
        </div>
      </MapScreen>
    ),
    phone: () => (
      <PhoneScreen title="Mes parcelles" sub="Moussa · agent de Diamel">
        <div className="space-y-2">
          {PARCELS.slice(4, 8).map((p) => (
            <div
              key={p.id}
              className={cn(
                "flex items-center gap-3 rounded-2xl bg-white p-3 ring-1",
                p.featured ? "ring-os-gold" : "ring-os-line",
              )}
            >
              <span
                className="size-8 shrink-0 rounded-lg"
                style={{ background: CROP_COLOR[p.crop] }}
              />
              <span className="min-w-0 text-[12px]">
                <span className="block truncate font-bold text-os-ink">{p.owner}</span>
                <span className="block text-os-muted">
                  {CROP_LABEL[p.crop]} · {fmt(p.hectares, 2)} ha
                </span>
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-os-brand-50 px-3 py-2 text-[11px] text-os-forest">
          <Check className="size-3.5" aria-hidden /> Disponible hors ligne
        </p>
      </PhoneScreen>
    ),
  },
  {
    label: "Registre",
    title: "Une identité permanente pour la parcelle : l'AgroID",
    instruction: "Ouvrez le suivi de la parcelle.",
    benefit:
      "Le registre garde la parcelle, son contour et son historique, même quand l'exploitant change.",
    nav: "parcelles",
    page: "Parcelle · Casier A4",
    phoneOwner: "App de l'agent",
    console: (go) => (
      <div className="grid h-full lg:grid-cols-[1fr_19rem]">
        <MapScreen view="parcel" selected className="hidden lg:block" />
        <div className="flex flex-col gap-3 overflow-hidden border-os-line bg-white p-4 lg:border-l">
          <AgroIdBadge />
          <dl className="grid grid-cols-2 gap-2 text-[12px]">
            <Field label="Exploitante" value={OWNER} />
            <Field label="Surface" value="1,12 ha" />
            <Field label="Culture" value="Riz · Sahel 108" />
            <Field label="Semis" value="12 juillet" />
          </dl>
          <div className="rounded-2xl bg-os-surface p-3 text-[12px]">
            <p className="font-bold text-os-ink">Historique</p>
            <ul className="mt-2 space-y-1.5 text-os-muted">
              <li>2026 · contour relevé par Moussa, ± 3,5 m</li>
              <li>2024 · Aminata devient exploitante</li>
              <li>2021 · parcelle enregistrée</li>
            </ul>
          </div>
          <Hot onClick={go} className="mt-auto w-full justify-center">
            Voir le suivi de la parcelle <ArrowRight className="size-4" aria-hidden />
          </Hot>
        </div>
      </div>
    ),
    phone: () => (
      <PhoneScreen title="Parcelle enregistrée" sub="Contour relevé au GPS">
        <Suspense fallback={<div className="h-44 rounded-2xl bg-os-map" />}>
          <SatMap view="contour" selected={FEATURED?.id ?? null} className="h-44 rounded-2xl" />
        </Suspense>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Kpi label="Surface" value="1,12 ha" />
          <Kpi label="Précision" value="± 3,5 m" />
        </div>
        <div className="mt-3 space-y-1.5 text-[11px] text-os-forest">
          <CheckLine>Aucun chevauchement</CheckLine>
          <CheckLine>Envoyée au registre</CheckLine>
        </div>
      </PhoneScreen>
    ),
  },
  {
    label: "Diagnostic",
    title: "Une photo, une analyse, la validation d'un agronome",
    instruction: "Confirmez le diagnostic proposé par l'IA.",
    benefit:
      "L'IA propose en tenant compte de la zone, de la culture et de la météo ; aucun conseil ne part sans un agronome.",
    nav: "diagnostics",
    page: "Diagnostics · à valider",
    phoneOwner: "App du producteur",
    console: (go) => (
      <div className="h-full overflow-hidden p-4 lg:p-5">
        <div className="grid gap-4 lg:grid-cols-[13rem_1fr]">
          <div className="overflow-hidden rounded-2xl bg-os-map p-3">
            <LeafArt />
            <p className="mt-2 text-[11px] text-white/70">
              Photo envoyée par {OWNER} · il y a 12 min
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-os-gold-deep">
              Proposition de l'IA · modèle v2.1
            </p>
            <p className="mt-1 text-xl font-bold text-os-ink">Pyriculariose du riz</p>
            <ConfidenceBar value={82} />
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Context icon={MapPin} label="Zone" value="Vallée, Ross Béthio" />
              <Context icon={Sprout} label="Stade" value="Tallage, 38 jours" />
              <Context icon={CloudRain} label="Météo" value="3 jours humides" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Hot onClick={go}>
                <Check className="size-4" aria-hidden /> Confirmer
              </Hot>
              <span className="rounded-xl px-4 py-2.5 text-[13px] font-bold text-os-forest ring-1 ring-os-line">
                Corriger
              </span>
            </div>
          </div>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_15rem]">
          <Table
            head={["Autres photos à valider", "Culture", "IA"]}
            rows={[
              ["Ousmane Sow · casier B2", "Riz", "Carence en zinc · 71 %"],
              ["Fatou Gaye · Ndombo", "Oignon", "Thrips · 77 %"],
              ["Awa Sarr · casier A1", "Riz", "Pyriculariose · 64 %"],
            ]}
          />
          <div className="relative hidden h-36 overflow-hidden rounded-2xl lg:block">
            <Suspense fallback={<div className="absolute inset-0 bg-os-map" />}>
              <SatMap view="zone" selected={FEATURED?.id ?? null} className="absolute inset-0" />
            </Suspense>
            <span className="absolute top-2 left-2 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-bold text-os-ink">
              14 parcelles de riz à moins de 3 km
            </span>
          </div>
        </div>
      </div>
    ),
    phone: () => (
      <PhoneScreen title="Photo de la plante" sub={OWNER}>
        <div className="overflow-hidden rounded-2xl bg-os-map p-3">
          <LeafArt />
        </div>
        <div className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-os-line">
          <p className="text-[11px] font-bold text-os-leaf">Analyse terminée</p>
          <p className="mt-0.5 text-[14px] font-bold text-os-ink">Pyriculariose probable</p>
          <p className="mt-2 rounded-lg bg-os-gold-soft px-2.5 py-1.5 text-[11px] text-os-ink">
            Un agronome vérifie avant de vous répondre.
          </p>
        </div>
      </PhoneScreen>
    ),
  },
  {
    label: "Conseil et produits",
    title: "La conduite à tenir et les produits homologués, près de chez le producteur",
    instruction: "Envoyez la recommandation au producteur.",
    benefit:
      "Le producteur sait quoi faire, avec quel produit homologué et chez quel fournisseur, dans l'app ou par SMS.",
    nav: "diagnostics",
    page: "Diagnostic confirmé",
    phoneOwner: "App du producteur",
    console: (go) => (
      <div className="h-full overflow-hidden p-4 lg:p-5">
        <p className="flex items-center gap-2 text-[12px] font-bold text-os-leaf">
          <BadgeCheck className="size-4" aria-hidden /> Confirmé par l'agronome
        </p>
        <p className="mt-1 text-xl font-bold text-os-ink">Pyriculariose du riz · {OWNER}</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-4 text-[12px] text-os-ink ring-1 ring-os-line">
            <p className="font-bold">Conduite à tenir</p>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-os-muted">
              <li>Retirer les feuilles les plus atteintes.</li>
              <li>Suspendre les apports d'azote cette semaine.</li>
              <li>Traitement fongicide si les taches progressent.</li>
            </ol>
          </div>
          <div>
            <p className="text-[12px] font-bold text-os-ink">Produits homologués recommandés</p>
            <div className="mt-2 space-y-2">
              <Offer
                name="Fongicide à base de tricyclazole"
                shop="Agri-Service Ross Béthio"
                price="6 500 FCFA"
                km="8 km"
              />
              <Offer
                name="Fongicide à base d'azoxystrobine"
                shop="Dépôt de la coopérative"
                price="7 200 FCFA"
                km="2 km"
              />
            </div>
          </div>
        </div>
        <Hot onClick={go} className="mt-4">
          <Bell className="size-4" aria-hidden /> Envoyer à {OWNER.split(" ")[0]}
        </Hot>
      </div>
    ),
    phone: () => (
      <PhoneScreen title="Réponse de l'agronome" sub="Reçue aussi par SMS">
        <div className="rounded-2xl bg-white p-3 ring-1 ring-os-line">
          <p className="text-[14px] font-bold text-os-ink">Pyriculariose du riz</p>
          <ul className="mt-2 space-y-1 text-[11px] text-os-muted">
            <li>• Retirez les feuilles atteintes</li>
            <li>• Pas d'azote cette semaine</li>
          </ul>
        </div>
        <p className="mt-3 text-[11px] font-bold text-os-ink">Où trouver le produit</p>
        <div className="mt-1.5 space-y-2">
          <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 ring-1 ring-os-line">
            <Store className="size-5 shrink-0 text-os-leaf" aria-hidden />
            <span className="text-[11px]">
              <span className="block font-bold text-os-ink">Dépôt de la coopérative</span>
              <span className="block text-os-muted">2 km · 7 200 FCFA</span>
            </span>
          </div>
          <div className="flex items-center gap-2.5 rounded-2xl bg-white p-2.5 ring-1 ring-os-line">
            <Store className="size-5 shrink-0 text-os-leaf" aria-hidden />
            <span className="text-[11px]">
              <span className="block font-bold text-os-ink">Agri-Service Ross Béthio</span>
              <span className="block text-os-muted">8 km · 6 500 FCFA</span>
            </span>
          </div>
        </div>
      </PhoneScreen>
    ),
  },
  {
    label: "Récolte",
    title: "La campagne suivie jusqu'à la récolte pesée",
    instruction: "Validez la pesée sur le téléphone de l'agent.",
    benefit:
      "La coopérative connaît sa production réelle, parcelle par parcelle, et peut la vendre d'avance.",
    nav: "campagne",
    page: "Campagne · Casier A4",
    phoneOwner: "App de l'agent",
    console: () => (
      <div className="h-full overflow-hidden p-4 lg:p-5">
        <p className="text-[12px] text-os-muted">Riz · Sahel 108 · semé le 12 juillet</p>
        <ol className="mt-3 grid grid-cols-4 gap-2">
          {["Semis", "Repiquage", "Entretien", "Récolte"].map((s, i) => (
            <li key={s} className="text-center">
              <span
                className={cn(
                  "mx-auto grid size-8 place-items-center rounded-full text-[12px] font-bold",
                  i < 3 ? "bg-os-leaf text-white" : "bg-os-gold text-os-ink",
                )}
              >
                {i < 3 ? <Check className="size-4" aria-hidden /> : 4}
              </span>
              <span className="mt-1.5 block text-[11px] text-os-ink">{s}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <Kpi label="Rendement attendu" value="5,8 t/ha" />
          <Kpi label="Production attendue (coop.)" value="104 t" />
          <Kpi label="Parcelles récoltées" value="11 / 16" />
        </div>
        <div className="mt-4 rounded-2xl bg-os-gold-soft p-3 text-[12px] text-os-ink">
          Pesée en cours sur le terrain : {OWNER}, casier A4.
        </div>
        <div className="mt-4">
          <Table
            head={["Dernières pesées", "Surface", "Rendement"]}
            rows={[
              ["Ousmane Sow · B2", "1,18 ha", "6,3 t/ha"],
              ["Mariama Ba · A2", "1,07 ha", "5,7 t/ha"],
              ["Modou Diop · C3", "1,16 ha", "5,2 t/ha"],
            ]}
          />
        </div>
      </div>
    ),
    phone: (go) => (
      <PhoneScreen title="Pesée de la récolte" sub={`${OWNER} · casier A4`}>
        <div className="grid grid-cols-2 gap-2">
          <Kpi label="Sacs pesés" value="85" />
          <Kpi label="Poids total" value="6 830 kg" />
        </div>
        <div className="mt-3 rounded-2xl bg-os-900 p-3 text-white">
          <p className="text-[11px] text-white/70">Rendement</p>
          <p className="text-2xl font-bold text-os-gold">6,1 t/ha</p>
          <p className="text-[11px] text-white/70">Attendu : 5,8 t/ha</p>
        </div>
        <Hot onClick={go} className="mt-4 w-full justify-center">
          <Scale className="size-4" aria-hidden /> Valider la pesée
        </Hot>
      </PhoneScreen>
    ),
  },
  {
    label: "Rapport",
    title: "Des indicateurs calculés depuis le terrain, un rapport prêt pour le bailleur",
    instruction: "Figez le rapport du trimestre.",
    benefit:
      "L'ONG ou le bailleur reçoit des chiffres qu'il peut défendre : chacun renvoie à une donnée du terrain.",
    nav: "rapports",
    page: "Rapports · programme riz durable",
    phoneOwner: "App du producteur",
    console: (go) => (
      <div className="h-full overflow-hidden p-4 lg:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <Indicator
            label="Rendement moyen"
            value="5,9 t/ha"
            note="+12 % depuis le départ"
            pct={84}
          />
          <Indicator
            label="Diagnostics traités en moins de 5 jours"
            value="91 %"
            note="cible 85 %"
            pct={100}
          />
          <Indicator label="Producteurs suivis" value="38 / 40" note="cible 40" pct={95} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-os-surface p-4">
          <span className="text-[12px] text-os-ink">
            <span className="block font-bold">Rapport du 3e trimestre</span>
            <span className="block text-os-muted">
              12 indicateurs · chiffres sur moins de 5 personnes masqués
            </span>
          </span>
          <Hot onClick={go}>
            <FileText className="size-4" aria-hidden /> Figer le rapport
          </Hot>
        </div>
        <div className="mt-4">
          <Table
            head={["Cadre de résultats", "Départ", "Aujourd'hui"]}
            rows={[
              ["Rendement moyen du riz", "5,3 t/ha", "5,9 t/ha"],
              ["Parcelles avec AgroID", "0", "16"],
              ["Producteurs alertés par SMS", "0", "61"],
            ]}
          />
        </div>
      </div>
    ),
    phone: () => (
      <PhoneScreen title="Ma campagne" sub={OWNER}>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-os-line">
          <p className="text-[11px] text-os-muted">Rendement par campagne (t/ha)</p>
          <MiniBars
            values={[
              ["2024", 5.4],
              ["2025", 5.9],
              ["2025", 5.6],
              ["2026", 6.1],
            ]}
          />
        </div>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-os-brand-50 px-3 py-2 text-[11px] text-os-forest">
          <Wheat className="size-3.5" aria-hidden /> Meilleure récolte en 4 campagnes
        </p>
      </PhoneScreen>
    ),
  },
  {
    label: "Financement",
    title: "Un score de fiabilité, partagé avec l'accord du producteur",
    instruction: "Sur le téléphone d'Aminata, acceptez le partage avec la banque.",
    benefit:
      "La banque ou l'IMF voit un dossier vérifiable ; le producteur décide de ce qu'il partage, la banque décide du crédit.",
    nav: "financement",
    page: "Financement · score SFA",
    phoneOwner: "App du producteur",
    console: () => <Sfa shared={false} />,
    phone: (go) => (
      <PhoneScreen title="Demande de partage" sub="Crédit de campagne">
        <div className="rounded-2xl bg-white p-3 ring-1 ring-os-line">
          <Banknote className="size-6 text-os-leaf" aria-hidden />
          <p className="mt-2 text-[13px] font-bold text-os-ink">
            La banque partenaire demande votre dossier
          </p>
          <ul className="mt-2 space-y-1 text-[11px] text-os-muted">
            <li>• Votre parcelle et son AgroID</li>
            <li>• Vos 4 dernières récoltes</li>
            <li>• Votre score de fiabilité</li>
          </ul>
          <p className="mt-2 text-[11px] text-os-muted">Pour cette demande uniquement.</p>
        </div>
        <Hot onClick={go} className="mt-4 w-full justify-center">
          <ShieldCheck className="size-4" aria-hidden /> J'accepte
        </Hot>
      </PhoneScreen>
    ),
  },
  {
    label: "Financement",
    title: "Le dossier de crédit part, complet et vérifiable",
    instruction: "Fin de la visite. Recommencez ou parlez-nous de votre projet.",
    benefit: "Du satellite au crédit : une seule donnée, saisie une fois, utile à chacun.",
    nav: "financement",
    page: "Financement · dossier de crédit",
    phoneOwner: "App du producteur",
    console: () => <Sfa shared />,
    phone: () => (
      <div className="grid h-full place-items-center bg-os-surface p-6 text-center">
        <div>
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-os-leaf text-white">
            <Check className="size-7" aria-hidden />
          </span>
          <p className="mt-4 text-[16px] font-bold text-os-ink">Dossier partagé</p>
          <p className="mt-1.5 text-[12px] text-os-muted">
            Vous pouvez retirer votre accord à tout moment.
          </p>
        </div>
      </div>
    ),
  },
];

const LAST = STEPS.length - 1;
/** Étapes de la frise (les deux temps du financement n'en font qu'une). */
const RAIL = STEPS.slice(0, LAST);

/* ------------------------------------------------------------------ */
/* Composant                                                           */
/* ------------------------------------------------------------------ */

export function ProductTour() {
  const [index, setIndex] = useState(0);
  const step = STEPS[index] ?? STEPS[0];
  if (!step) return null;
  const go = () => setIndex((i) => Math.min(i + 1, LAST));
  const railIndex = Math.min(index, RAIL.length - 1);

  return (
    <div className="font-os text-left">
      {/* Consigne */}
      <div className="flex flex-col gap-4 rounded-t-[1.6rem] bg-os-900 p-4 text-white sm:p-5 lg:flex-row lg:items-center lg:justify-between lg:rounded-t-[2rem] lg:px-7">
        <div aria-live="polite" className="min-w-0">
          <p className="text-[12px] font-bold text-os-gold">
            Visite guidée · étape {railIndex + 1} sur {RAIL.length}
          </p>
          <p className="mt-1 text-lg leading-snug font-bold sm:text-xl">{step.title}</p>
          <p className="mt-1 text-[13px] text-white/75">{step.instruction}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[13px] font-bold text-white ring-1 ring-white/25 transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none disabled:opacity-40"
          >
            <ArrowLeft className="size-4" aria-hidden /> Précédent
          </button>
          {index < LAST ? (
            <button
              type="button"
              onClick={go}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-[13px] font-bold text-os-forest transition hover:bg-os-brand-50 focus-visible:ring-2 focus-visible:ring-os-gold focus-visible:outline-none"
            >
              Suivant <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIndex(0)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-os-gold px-3.5 py-2.5 text-[13px] font-bold text-os-ink transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              <RotateCcw className="size-4" aria-hidden /> Recommencer
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 rounded-b-[1.6rem] bg-os-deep p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_16.5rem] lg:rounded-b-[2rem] lg:p-6">
        {/* Console */}
        <div className="flex h-[30rem] min-w-0 overflow-hidden rounded-[18px] bg-os-surface shadow-2xl ring-1 ring-black/20 sm:h-[34rem]">
          <aside aria-hidden className="hidden w-52 shrink-0 flex-col bg-os-900 md:flex">
            <div className="flex h-16 items-center gap-2.5 px-4">
              <span className="grid size-9 place-items-center rounded-xl bg-white p-1.5">
                <img src="/images/pest-ai-mark.png" alt="" className="h-6 w-auto" />
              </span>
              <span>
                <span className="block text-[14px] leading-none font-bold text-white">
                  PEST AI <span className="text-os-gold">OS</span>
                </span>
                <span className="mt-1 block text-[10px] text-os-brand-200">Espace coopérative</span>
              </span>
            </div>
            <div className="px-3 pb-3">
              <span className="flex items-center gap-2 rounded-xl bg-os-800 px-2.5 py-2 text-[11px] font-bold text-white">
                <Building2 className="size-3.5 text-os-brand-200" />
                <span className="flex-1 truncate">Coop. de Diamel (démo)</span>
                <ChevronsUpDown className="size-3.5 text-white/45" />
              </span>
            </div>
            <ul className="space-y-0.5 px-3">
              {NAV.map((n) => {
                const on = n.id === step.nav;
                return (
                  <li
                    key={n.id}
                    className={cn(
                      "flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[12px] transition-colors",
                      on ? "bg-white font-bold text-os-forest shadow" : "font-medium text-white",
                    )}
                  >
                    <n.icon
                      className={cn("size-4 shrink-0", on ? "text-os-forest" : "text-os-brand-200")}
                    />
                    {n.label}
                  </li>
                );
              })}
            </ul>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-os-line bg-white px-4">
              <p className="truncate text-[14px] font-bold text-os-ink">{step.page}</p>
              <span className="flex shrink-0 items-center gap-2">
                <span className="hidden rounded-full bg-os-gold-soft px-2.5 py-1 text-[11px] font-bold text-os-gold-deep sm:inline">
                  Hivernage 2026
                </span>
                <span className="grid size-8 place-items-center rounded-full bg-os-forest text-[11px] font-bold text-white">
                  FD
                </span>
              </span>
            </div>
            <div key={index} className="relative min-h-0 flex-1 animate-rise">
              <div className="absolute inset-0">{step.console(go)}</div>
            </div>
          </div>
        </div>

        {/* Téléphone */}
        <div className="mx-auto w-full max-w-[16.5rem]">
          <p className="mb-2 text-center text-[11px] font-bold text-white/70">{step.phoneOwner}</p>
          <div className="rounded-[2.4rem] bg-black p-2 shadow-2xl ring-1 ring-white/15">
            <div
              key={`t-${index}`}
              className="h-[29rem] animate-rise overflow-hidden rounded-[2rem] bg-os-surface sm:h-[31rem]"
            >
              {step.phone(go)}
            </div>
          </div>
        </div>

        {/* Frise */}
        <div className="lg:col-span-2">
          <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {RAIL.map((s, i) => {
              const done = i < railIndex || index === LAST;
              const on = i === railIndex && index !== LAST;
              return (
                <li key={s.label + i}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-current={on ? "step" : undefined}
                    className="group w-full text-left focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        "block h-1.5 rounded-full transition-colors",
                        on
                          ? "bg-os-gold"
                          : done
                            ? "bg-os-leaf"
                            : "bg-white/15 group-hover:bg-white/30",
                      )}
                    />
                    <span
                      className={cn(
                        "mt-2 block truncate text-[11px] font-bold group-focus-visible:underline",
                        on ? "text-white" : "text-white/55",
                      )}
                    >
                      {i + 1}. {s.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-[13px] leading-relaxed text-white/85">{step.benefit}</p>
          <p className="mt-2 text-[11px] text-white/55">
            Démonstration : fonctions réelles de PEST AI, fond satellite réel ; exploitants,
            chiffres, fournisseurs et banque fictifs.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Éléments                                                            */
/* ------------------------------------------------------------------ */

/** Élément à toucher pour avancer : cerclé d'or, avec un halo. */
function Hot({
  onClick,
  children,
  className,
}: {
  onClick: Go;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex animate-halo items-center gap-2 rounded-xl bg-os-forest px-4 py-2.5 text-[13px] font-bold text-white ring-2 ring-os-gold transition hover:bg-os-800 focus-visible:ring-4 focus-visible:outline-none active:scale-[0.98] motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </button>
  );
}

function MapScreen({
  view = "zone",
  selected = false,
  select,
  className = "",
  children,
}: {
  view?: "zone" | "parcel";
  selected?: boolean;
  select?: Go;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("relative h-full", className)}>
      <Suspense fallback={<div className="absolute inset-0 bg-os-map" />}>
        <SatMap
          view={view}
          selected={selected ? (FEATURED?.id ?? null) : null}
          highlight={!selected}
          {...(select ? { onSelect: (id: string) => id === FEATURED?.id && select() } : {})}
          className="absolute inset-0"
        />
      </Suspense>
      {children}
      {select ? (
        <button
          type="button"
          onClick={select}
          className="absolute right-3 bottom-3 inline-flex animate-halo items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-[12px] font-bold text-os-forest ring-2 ring-os-gold motion-reduce:animate-none"
        >
          <MapPin className="size-4" aria-hidden /> Parcelle d'{OWNER.split(" ")[0]}
        </button>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-2.5 ring-1 ring-os-line">
      <p className="text-[10px] text-os-muted">{label}</p>
      <p className="mt-0.5 text-[15px] font-bold text-os-ink tabular-nums">{value}</p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-os-surface p-2.5">
      <dt className="text-[10px] text-os-muted">{label}</dt>
      <dd className="mt-0.5 font-bold text-os-ink">{value}</dd>
    </div>
  );
}

function AgroIdBadge() {
  return (
    <div className="rounded-2xl bg-os-deep p-3.5 text-white">
      <p className="text-[10px] text-white/60">AgroID · identité permanente</p>
      <p className="mt-1 text-lg font-bold tracking-wide text-os-gold">{AGROID}</p>
      <p className="mt-1 text-[11px] text-white/70">Casier A4 · périmètre de Ross Béthio</p>
    </div>
  );
}

function CheckLine({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2">
      <span className="grid size-4 place-items-center rounded-full bg-os-leaf text-white">
        <Check className="size-2.5" aria-hidden />
      </span>
      {children}
    </p>
  );
}

function PhoneScreen({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="bg-os-forest px-4 pt-7 pb-4 text-white">
        <p className="text-[15px] leading-tight font-bold">{title}</p>
        <p className="mt-0.5 text-[11px] text-white/70">{sub}</p>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden p-3">{children}</div>
    </div>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  return (
    <div className="mt-3 max-w-sm">
      <div className="flex justify-between text-[11px] text-os-muted">
        <span>Confiance</span>
        <span className="font-bold text-os-ink">{value} %</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-os-subtle">
        <div className="h-full rounded-full bg-os-leaf" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function Context({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white p-2.5 ring-1 ring-os-line">
      <p className="flex items-center gap-1.5 text-[10px] text-os-muted">
        <Icon className="size-3" aria-hidden /> {label}
      </p>
      <p className="mt-0.5 text-[12px] font-bold text-os-ink">{value}</p>
    </div>
  );
}

function Offer({
  name,
  shop,
  price,
  km,
}: {
  name: string;
  shop: string;
  price: string;
  km: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-2.5 ring-1 ring-os-line">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-os-brand-50 text-os-leaf">
        <Package className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 text-[11px]">
        <span className="block truncate font-bold text-os-ink">{name}</span>
        <span className="block truncate text-os-muted">
          {shop} · {km}
        </span>
      </span>
      <span className="shrink-0 text-[12px] font-bold text-os-ink">{price}</span>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-os-line">
      <table className="w-full text-left text-[11px]">
        <thead className="bg-os-subtle text-os-muted">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={cn("px-3 py-2 font-bold", i > 0 && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.join()} className="border-t border-os-line">
              {r.map((c, i) => (
                <td
                  key={i}
                  className={cn(
                    "px-3 py-2",
                    i === 0 ? "text-os-ink" : "text-right font-bold text-os-ink",
                  )}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Indicator({
  label,
  value,
  note,
  pct,
}: {
  label: string;
  value: string;
  note: string;
  pct: number;
}) {
  return (
    <div className="rounded-2xl bg-white p-3.5 ring-1 ring-os-line">
      <p className="text-[11px] leading-snug text-os-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-os-ink">{value}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-os-subtle">
        <div className="h-full rounded-full bg-os-leaf" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-[10px] text-os-muted">{note}</p>
    </div>
  );
}

function MiniBars({ values }: { values: [string, number][] }) {
  return (
    <div className="mt-2">
      <div className="flex h-24 items-end gap-2">
        {values.map(([y, v], i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] font-bold text-os-ink">{fmt(v)}</span>
            <span
              className={cn(
                "w-full rounded-t-[4px]",
                i === values.length - 1 ? "bg-os-gold" : "bg-os-leaf/60",
              )}
              style={{ height: `${(v - 4.5) * 40}px` }}
            />
            <span className="text-[9px] text-os-muted">{y}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Sfa({ shared }: { shared: boolean }) {
  const factors: [string, number][] = [
    ["Parcelle identifiée (AgroID)", 12],
    ["Rendements réguliers, pesés", 10],
    ["Suivi de l'agent", 6],
    ["Problèmes traités à temps", 4],
    ["Zone exposée aux inondations", -3],
  ];
  return (
    <div className="h-full overflow-hidden p-4 lg:p-5">
      <div className="grid gap-4 lg:grid-cols-[12rem_1fr]">
        <div className="rounded-2xl bg-os-deep p-4 text-white">
          <p className="flex items-center gap-1.5 text-[11px] text-white/65">
            <Gauge className="size-3.5" aria-hidden /> Score de fiabilité
          </p>
          <p className="mt-1 text-5xl font-bold text-os-gold">74</p>
          <p className="text-[11px] text-white/65">sur 100 · fiable · SFA v1.3</p>
          <p className="mt-3 text-[11px] text-white/65">{OWNER}</p>
        </div>
        <div>
          <p className="text-[12px] font-bold text-os-ink">Ce qui fait le score</p>
          <ul className="mt-2 space-y-1.5">
            {factors.map(([l, v]) => (
              <li key={l} className="flex items-center justify-between gap-3 text-[12px]">
                <span className="text-os-muted">{l}</span>
                <span className={cn("font-bold", v > 0 ? "text-os-leaf" : "text-os-gold-deep")}>
                  {v > 0 ? "+" : "−"}
                  {Math.abs(v)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-4">
        <Table
          head={["Dossier de crédit · campagnes", "Surface", "Rendement pesé"]}
          rows={[
            ["Hivernage 2024", "1,12 ha", "5,4 t/ha"],
            ["Contre-saison 2025", "1,12 ha", "5,9 t/ha"],
            ["Hivernage 2026", "1,12 ha", "6,1 t/ha"],
          ]}
        />
      </div>
      <div
        className={cn(
          "mt-4 flex items-center gap-3 rounded-2xl p-3.5 text-[12px]",
          shared ? "bg-os-brand-50 text-os-forest" : "bg-os-gold-soft text-os-ink",
        )}
      >
        {shared ? <BadgeCheck className="size-5 shrink-0" aria-hidden /> : null}
        {shared ? (
          <span>
            <span className="block font-bold">
              Dossier de crédit transmis à la banque partenaire
            </span>
            <span className="block">
              Avec l'accord d'{OWNER.split(" ")[0]} · la décision reste celle de la banque
            </span>
          </span>
        ) : (
          <span>
            <span className="block font-bold">Dossier de crédit prêt</span>
            <span className="block">En attente de l'accord de la productrice pour le partager</span>
          </span>
        )}
      </div>
    </div>
  );
}

/** Feuille de riz avec des lésions (illustration). */
function LeafArt() {
  return (
    <svg viewBox="0 0 320 90" className="block h-auto w-full" aria-hidden>
      <path d="M6 58 C 90 20, 230 18, 314 34 C 230 40, 100 52, 6 64 Z" fill="#3a9442" />
      <path
        d="M10 61 C 110 40, 230 30, 312 34"
        stroke="#7fc286"
        strokeWidth="1.2"
        fill="none"
        opacity="0.6"
      />
      {[
        [92, 44],
        [150, 37],
        [205, 34],
        [250, 33],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(-8)`}>
          <path d="M-14 0 L0 -5 L14 0 L0 5 Z" fill="#8a5a2b" />
          <path d="M-6 0 L0 -2 L6 0 L0 2 Z" fill="#cfc6b4" />
        </g>
      ))}
    </svg>
  );
}
