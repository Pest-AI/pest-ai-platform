import { ArrowUp, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Logo } from "./Nav";
import { DEMO_URL } from "@/lib/contact";
import { SocialLinks } from "./SocialIcons";
import {
  EMAIL,
  GhostLink,
  LOCATION,
  PHONE_DISPLAY,
  PHONE_TEL,
  PillLink,
  Reveal,
  WHATSAPP_URL,
} from "./shared";

export function FinalCta({
  title = "Donner une nouvelle dimension à l'intelligence agricole commence ici.",
}: {
  title?: string;
}) {
  return (
    <section id="contact" className="scroll-mt-16 bg-paper px-3 py-3 md:px-6 md:py-6">
      <Reveal className="mx-auto max-w-[90rem] rounded-[2.5rem] bg-sun px-6 py-16 text-sun-foreground md:px-16 md:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <div>
            <h2 className="text-[2.4rem] leading-[1.02] md:text-6xl lg:text-7xl">{title}</h2>
            <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed md:text-xl">
              Vous êtes une coopérative, une institution, une organisation agricole, un partenaire
              technologique ou un acteur du financement agricole ? Découvrez comment PEST AI peut
              accompagner vos ambitions.
            </p>
            <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
              <PillLink href={DEMO_URL}>Demander une démo</PillLink>
              <GhostLink href="/produit">Comment ça marche</GhostLink>
            </div>
          </div>
          <ul className="mx-auto mt-12 flex max-w-4xl flex-col items-center gap-4 border-t border-sun-foreground/20 pt-8 text-[0.95rem] font-medium md:flex-row md:justify-center md:gap-10">
            <li>
              <a href={PHONE_TEL} className="flex items-center gap-3 hover:underline">
                <Phone className="h-4 w-4" /> {PHONE_DISPLAY}
              </a>
            </li>
            <li>
              <a href={`mailto:${EMAIL}`} className="flex items-center gap-3 hover:underline">
                <Mail className="h-4 w-4" /> {EMAIL}
              </a>
            </li>
            <li className="flex items-center gap-3">
              <MapPin className="h-4 w-4" /> {LOCATION}
            </li>
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

type FooterLink =
  | { label: string; hash: string }
  | {
      label: string;
      page:
        | "/about"
        | "/produit"
        | "/finance"
        | "/offres"
        | "/cooperatives"
        | "/ong"
        | "/institutions"
        | "/agro-industriels"
        | "/partenaires/fournisseurs"
        | "/ressources"
        | "/contact";
      pageHash?: string;
    };

const FOOTER_COLS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Plateforme",
    links: [
      { label: "Démo interactive", hash: "demo" },
      { label: "Pourquoi PEST AI", hash: "pourquoi" },
      { label: "Le produit", page: "/produit" },
      { label: "Offres et pilote", page: "/offres" },
      { label: "AgroID, SFA, Fary", page: "/produit", pageHash: "composants" },
      { label: "Données et sécurité", page: "/produit", pageHash: "donnees" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: "Coopératives", page: "/cooperatives" },
      { label: "Agro-industriels", page: "/agro-industriels" },
      { label: "ONG et programmes", page: "/ong" },
      { label: "Institutions et bailleurs", page: "/institutions" },
      { label: "Banques, IMF et assureurs", page: "/finance" },
      { label: "Appel à partenariat fournisseurs", page: "/partenaires/fournisseurs" },
    ],
  },
  {
    title: "Ressources",
    links: [
      { label: "À propos", page: "/about" },
      { label: "Contact", page: "/contact" },
      { label: "Blog & Insights", page: "/ressources", pageHash: "blog" },
      { label: "Questions fréquentes", hash: "faq" },
      { label: "Sur le terrain", hash: "traction" },
      { label: "Comment démarrer", hash: "demarrer" },
    ],
  },
];

const footerLinkClass =
  "block w-fit text-on-dark-soft transition-all duration-300 hover:translate-x-1 hover:text-on-dark";

export function Footer() {
  return (
    <footer id="ressources" className="bg-paper px-3 pb-3 md:px-6 md:pb-6">
      <div className="relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-[2.5rem] bg-forest text-on-dark">
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-full bg-hero-glow opacity-60"
        />
        <div className="px-6 pt-14 md:px-16 md:pt-16">
          <div className="flex flex-col gap-8 border-b border-line-dark pb-12 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <Logo tone="light" />
              <p className="mt-6 text-[1.7rem] leading-[1.15] md:text-4xl">
                L'intelligence agricole africaine,{" "}
                <span className="text-sun">parcelle après parcelle.</span>
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <PillLink href={DEMO_URL} tone="light">
                Demander une démo
              </PillLink>
              <GhostLink href={WHATSAPP_URL} tone="light" external>
                WhatsApp
              </GhostLink>
            </div>
          </div>

          <div className="grid gap-12 py-12 lg:grid-cols-[1fr_2fr]">
            <div className="max-w-sm">
              <p className="text-[0.95rem] leading-relaxed text-on-dark-soft">
                L'infrastructure d'intelligence agricole qui donne à chaque parcelle une identité
                numérique. Une initiative de l'écosystème Ecliptix.
              </p>
              <ul className="mt-6 space-y-3 text-[0.95rem]">
                <li>
                  <a
                    href={PHONE_TEL}
                    className="flex items-center gap-3 text-on-dark-soft transition-colors hover:text-on-dark"
                  >
                    <Phone className="h-4 w-4 text-sun" /> {PHONE_DISPLAY}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${EMAIL}`}
                    className="flex items-center gap-3 break-all text-on-dark-soft transition-colors hover:text-on-dark"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-sun" /> {EMAIL}
                  </a>
                </li>
                <li className="flex items-center gap-3 text-on-dark-soft">
                  <MapPin className="h-4 w-4 shrink-0 text-sun" /> {LOCATION}
                </li>
              </ul>
              <SocialLinks className="mt-7" />
            </div>
            <div className="grid grid-cols-2 gap-10 text-[0.95rem] md:grid-cols-3">
              {FOOTER_COLS.map((col) => (
                <div key={col.title} className="space-y-3">
                  <p className="text-xs font-semibold tracking-[0.18em] text-sun uppercase">
                    {col.title}
                  </p>
                  {col.links.map((l) =>
                    "page" in l ? (
                      <Link
                        key={l.label}
                        to={l.page}
                        {...(l.pageHash ? { hash: l.pageHash } : {})}
                        className={footerLinkClass}
                      >
                        {l.label}
                      </Link>
                    ) : (
                      <Link key={l.label} to="/" hash={l.hash} className={footerLinkClass}>
                        {l.label}
                      </Link>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <p
          aria-hidden
          className="pointer-events-none -mb-[0.18em] select-none px-4 text-center font-brand text-[22vw] leading-none font-bold tracking-tight text-on-dark/[0.06] md:text-[15rem]"
        >
          PEST AI
        </p>

        <div className="flex flex-col justify-between gap-3 border-t border-line-dark px-6 py-6 text-sm text-on-dark-soft md:flex-row md:items-center md:px-16">
          <p>© {new Date().getFullYear()} PEST AI SAS. Tous droits réservés.</p>
          <nav aria-label="Informations légales" className="flex flex-wrap gap-x-5 gap-y-1">
            <Link to="/mentions-legales" className="hover:text-on-dark">
              Mentions légales
            </Link>
            <Link to="/confidentialite" className="hover:text-on-dark">
              Confidentialité
            </Link>
            <Link to="/conditions" className="hover:text-on-dark">
              Conditions d'utilisation
            </Link>
          </nav>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-2 self-start font-semibold text-on-dark transition-colors hover:text-sun md:self-auto"
          >
            Haut de page <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
