import { ArrowUp, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Logo } from "./Nav";
import { DEMO_URL } from "@/lib/contact";
import { SocialLinks } from "./SocialIcons";
import { Newsletter } from "./Newsletter";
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
import { bi, useI18n, type Tx } from "@/i18n";

export function FinalCta({
  title = bi(
    "Donner une nouvelle dimension à l'intelligence agricole commence ici.",
    "A new dimension for agricultural intelligence starts here.",
  ),
}: {
  title?: Tx;
}) {
  const { tr, t, lp } = useI18n();
  return (
    <section id="contact" className="scroll-mt-16 bg-paper px-3 py-3 md:px-6 md:py-6">
      <Reveal className="mx-auto max-w-[90rem] rounded-[2.5rem] bg-sun px-6 py-16 text-sun-foreground md:px-16 md:py-24">
        <div className="mx-auto max-w-5xl text-center">
          <div>
            <h2 className="text-[2.4rem] leading-[1.02] md:text-6xl lg:text-7xl">{t(title)}</h2>
            <p className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed md:text-xl">
              {tr(
                "Vous êtes une coopérative, une institution, une organisation agricole, un partenaire technologique ou un acteur du financement agricole ? Découvrez comment PEST AI peut accompagner vos ambitions.",
                "Are you a cooperative, an institution, a farming organisation, a technology partner or an agricultural lender? Find out how PEST AI can support your goals.",
              )}
            </p>
            <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
              <PillLink href={lp(DEMO_URL)}>{tr("Demander une démo", "Book a demo")}</PillLink>
              <GhostLink href={lp("/produit")}>{tr("Comment ça marche", "How it works")}</GhostLink>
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
              <MapPin className="h-4 w-4" /> {tr(LOCATION, "Cité Vauvert, Saint-Louis, Senegal")}
            </li>
          </ul>
        </div>
      </Reveal>
    </section>
  );
}

type FooterLink =
  | { label: Tx; hash: string }
  | {
      label: Tx;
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

const FOOTER_COLS: { title: Tx; links: FooterLink[] }[] = [
  {
    title: bi("Plateforme", "Platform"),
    links: [
      { label: bi("Démo en vidéo", "Video demo"), hash: "demo" },
      { label: bi("Pourquoi PEST AI", "Why PEST AI"), hash: "pourquoi" },
      { label: bi("Le produit", "The product"), page: "/produit" },
      { label: bi("Offres et pilote", "Plans and pilot"), page: "/offres" },
      { label: "AgroID, SFA, Fary", page: "/produit", pageHash: "composants" },
      {
        label: bi("Données et sécurité", "Data and security"),
        page: "/produit",
        pageHash: "donnees",
      },
    ],
  },
  {
    title: "Solutions",
    links: [
      { label: bi("Coopératives", "Cooperatives"), page: "/cooperatives" },
      { label: bi("Agro-industriels", "Agribusinesses"), page: "/agro-industriels" },
      { label: bi("ONG et programmes", "NGOs and programmes"), page: "/ong" },
      { label: bi("Institutions et bailleurs", "Institutions and donors"), page: "/institutions" },
      { label: bi("Banques, IMF et assureurs", "Banks, MFIs and insurers"), page: "/finance" },
      {
        label: bi("Appel à partenariat fournisseurs", "Call for input suppliers"),
        page: "/partenaires/fournisseurs",
      },
    ],
  },
  {
    title: bi("Ressources", "Resources"),
    links: [
      { label: bi("À propos", "About"), page: "/about" },
      { label: "Contact", page: "/contact" },
      { label: bi("Blog & Insights", "Blog & insights"), page: "/ressources", pageHash: "blog" },
      { label: bi("Questions fréquentes", "FAQ"), hash: "faq" },
      { label: bi("Sur le terrain", "In the field"), hash: "traction" },
      { label: bi("Comment démarrer", "How to get started"), hash: "demarrer" },
    ],
  },
];

const footerLinkClass =
  "block w-fit text-on-dark-soft transition-all duration-300 hover:translate-x-1 hover:text-on-dark";

export function Footer() {
  const { tr, t, lp } = useI18n();
  return (
    <>
      <Newsletter />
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
                  {tr("L'intelligence agricole africaine,", "African agricultural intelligence,")}{" "}
                  <span className="text-sun">
                    {tr("parcelle après parcelle.", "plot by plot.")}
                  </span>
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row">
                <PillLink href={lp(DEMO_URL)} tone="light">
                  {tr("Demander une démo", "Book a demo")}
                </PillLink>
                <GhostLink href={WHATSAPP_URL} tone="light" external>
                  WhatsApp
                </GhostLink>
              </div>
            </div>

            <div className="grid gap-12 py-12 lg:grid-cols-[1fr_2fr]">
              <div className="max-w-sm">
                <p className="text-[0.95rem] leading-relaxed text-on-dark-soft">
                  {tr(
                    "L'infrastructure d'intelligence agricole qui donne à chaque parcelle une identité numérique. Une initiative de l'écosystème Ecliptix.",
                    "The agricultural intelligence infrastructure that gives every plot a digital identity. An initiative of the Ecliptix ecosystem.",
                  )}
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
                    <MapPin className="h-4 w-4 shrink-0 text-sun" />{" "}
                    {tr(LOCATION, "Cité Vauvert, Saint-Louis, Senegal")}
                  </li>
                </ul>
                <SocialLinks className="mt-7" />
              </div>
              <div className="grid grid-cols-2 gap-10 text-[0.95rem] md:grid-cols-3">
                {FOOTER_COLS.map((col) => (
                  <div key={t(col.title)} className="space-y-3">
                    <p className="text-xs font-semibold tracking-[0.18em] text-sun uppercase">
                      {t(col.title)}
                    </p>
                    {col.links.map((l) =>
                      "page" in l ? (
                        <Link
                          key={t(l.label)}
                          to={lp(l.page)}
                          {...(l.pageHash ? { hash: l.pageHash } : {})}
                          className={footerLinkClass}
                        >
                          {t(l.label)}
                        </Link>
                      ) : (
                        <Link
                          key={t(l.label)}
                          to={lp("/")}
                          hash={l.hash}
                          className={footerLinkClass}
                        >
                          {t(l.label)}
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
            <p>
              © {new Date().getFullYear()} PEST AI SAS.{" "}
              {tr("Tous droits réservés.", "All rights reserved.")}
            </p>
            <nav
              aria-label={tr("Informations légales", "Legal information")}
              className="flex flex-wrap gap-x-5 gap-y-1"
            >
              <Link to="/mentions-legales" className="hover:text-on-dark">
                {tr("Mentions légales", "Legal notice")}
              </Link>
              <Link to="/confidentialite" className="hover:text-on-dark">
                {tr("Confidentialité", "Privacy")}
              </Link>
              <Link to="/conditions" className="hover:text-on-dark">
                {tr("Conditions d'utilisation", "Terms of use")}
              </Link>
            </nav>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="inline-flex items-center gap-2 self-start font-semibold text-on-dark transition-colors hover:text-sun md:self-auto"
            >
              {tr("Haut de page", "Back to top")} <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
