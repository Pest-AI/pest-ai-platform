import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, HandHeart, Smartphone, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { BrowserFrame, LoopVideo, PhoneFrame } from "@/components/produit/media";
import { Eyebrow, Reveal } from "./shared";

type Tab = {
  id: string;
  label: string;
  icon: typeof Users;
  title: string;
  points: string[];
  video: string;
  poster: string;
  device: "browser" | "phone";
  alt: string;
};

const TABS: Tab[] = [
  {
    id: "cooperatives",
    label: "Coopératives",
    icon: Users,
    title: "Votre coopérative, parcelle par parcelle.",
    points: [
      "Chaque producteur enregistré avec son numéro d'adhérent, son village et ses parcelles.",
      "Chaque parcelle reçoit un AgroID, son contour relevé au GPS et son exploitant.",
      "La campagne suivie jusqu'à la récolte : production attendue, production récoltée.",
    ],
    video: "video-cooperative.mp4",
    poster: "poster-cooperative.webp",
    device: "browser",
    alt: "Démonstration du Web OS d'une coopérative : producteurs, parcelles AgroID et production",
  },
  {
    id: "ong",
    label: "ONG et programmes",
    icon: HandHeart,
    title: "Suivre un programme de bout en bout.",
    points: [
      "Un cadre de résultats : valeur de départ, cible, et où vous en êtes, calculé depuis le terrain.",
      "Des chiffres agrégés par coopérative, masqués sous 5 personnes : aucun nom de producteur.",
      "Le rapport bailleur préparé en quatre étapes, figé, puis exporté en PDF et Excel.",
    ],
    video: "video-ong.mp4",
    poster: "poster-ong.webp",
    device: "browser",
    alt: "Démonstration de l'espace programme d'une ONG : cadre de résultats, indicateur et rapport bailleur",
  },
  {
    id: "terrain",
    label: "Agent terrain",
    icon: Smartphone,
    title: "L'application de l'agent, au champ.",
    points: [
      "Son agenda de visites, avec un rappel avant chaque rendez-vous.",
      "Fiches des producteurs et des parcelles, enrôlement, visite et diagnostic photo.",
      "Connexion rapide par code PIN ; les saisies faites hors réseau partent à la synchronisation.",
    ],
    video: "video-terrain.mp4",
    poster: "poster-terrain.webp",
    device: "phone",
    alt: "Démonstration de l'application terrain : agenda, liste des producteurs et fiche producteur",
  },
];

/** Accueil : le produit réel, en vidéo, pour chaque type d'utilisateur. */
export function ProductShowcase() {
  const [active, setActive] = useState(TABS[0]!.id);
  const tab = TABS.find((t) => t.id === active) ?? TABS[0]!;
  return (
    <section id="demo" className="scroll-mt-16 bg-mist py-20 md:py-28">
      <div className="mx-auto max-w-[88rem] px-5 md:px-10">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">PEST AI OS en action</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.05] md:text-6xl">Le produit, tel qu'il est.</h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Les vrais écrans de PEST AI OS, utilisés par les coopératives, les ONG et leurs agents
            de terrain.
          </p>
        </Reveal>

        <div
          role="tablist"
          aria-label="Choisir un espace"
          className="mx-auto mt-10 flex w-max max-w-full gap-1 overflow-x-auto rounded-full bg-paper p-1.5 shadow-soft"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              id={`demo-tab-${t.id}`}
              aria-selected={t.id === active}
              aria-controls={`demo-panel-${t.id}`}
              onClick={() => setActive(t.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[0.95rem] font-semibold transition-colors md:px-6",
                t.id === active
                  ? "bg-forest text-on-dark"
                  : "text-ink-soft hover:bg-folder hover:text-forest",
              )}
            >
              <t.icon className="size-4" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={`demo-panel-${tab.id}`}
          aria-labelledby={`demo-tab-${tab.id}`}
          className="mt-10 grid items-center gap-10 md:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:gap-16"
        >
          <div className="lg:order-1">
            <h3 className="text-3xl leading-tight md:text-4xl">{tab.title}</h3>
            <ul className="mt-7 space-y-4">
              {tab.points.map((p) => (
                <li key={p} className="flex gap-3 text-[1.05rem] leading-relaxed text-ink-soft">
                  <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-leaf-soft text-leaf">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <Link
              to="/produit"
              hash="visite"
              className="mt-9 inline-flex items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline"
            >
              Faire la visite guidée
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="lg:order-2">
            {tab.device === "browser" ? (
              <BrowserFrame>
                <LoopVideo name={tab.video} poster={tab.poster} label={tab.alt} />
              </BrowserFrame>
            ) : (
              <PhoneFrame>
                <LoopVideo name={tab.video} poster={tab.poster} label={tab.alt} />
              </PhoneFrame>
            )}
          </div>
        </div>
        <p className="mt-8 text-center text-sm text-ink-soft">
          Images de l'espace de démonstration de PEST AI OS : noms et chiffres fictifs.
        </p>
      </div>
    </section>
  );
}
