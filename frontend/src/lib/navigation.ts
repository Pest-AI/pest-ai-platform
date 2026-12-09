/**
 * Navigation latérale du Web OS, par espace.
 *
 * Les entrées suivent les modules du plan MVP (J9 → J23). Une entrée sans `href`
 * n'est pas encore livrée : elle s'affiche « Bientôt » et n'est pas cliquable.
 * Les modules d'après le MVP (recommandations, programmes, rapports) n'apparaissent
 * pas tant qu'ils ne sont pas planifiés dans le sprint en cours.
 */
export type NavIcon =
  | "home"
  | "fingerprint"
  | "users"
  | "layers"
  | "calendar"
  | "wheat"
  | "route"
  | "eye"
  | "leaf"
  | "chart"
  | "building"
  | "mail"
  | "shield"
  | "scroll"
  | "map"
  | "team"
  | "book";

export type NavItem = { label: string; icon: NavIcon; href?: string };
export type NavSection = { title?: string; items: NavItem[] };

/** Entrée ajoutée à la navigation d'un agronome (voir AppShell) : référentiel tenu par PEST AI. */
export const KNOWLEDGE_ITEM: NavItem = {
  label: "Base de connaissances",
  icon: "book",
  href: "/connaissances",
};

export const COOPERATIVE_NAV: NavSection[] = [
  {
    title: "Pilotage",
    items: [
      { label: "Vue d'ensemble", icon: "home", href: "/tableau-de-bord" },
    ],
  },
  {
    title: "Registre",
    items: [
      { label: "Producteurs", icon: "users", href: "/producteurs" }, // J9
      { label: "Parcelles & AgroID", icon: "map", href: "/parcelles" }, // J14
      { label: "SMS aux producteurs", icon: "mail", href: "/sms" }, // lot 17
    ],
  },
  {
    title: "Production",
    items: [
      { label: "Campagnes", icon: "calendar", href: "/campagnes" }, // J16 → J17
      { label: "Itinéraires", icon: "route", href: "/itineraires" }, // lot 3
      { label: "Production attendue", icon: "wheat", href: "/rendements" }, // lot 6
    ],
  },
  {
    title: "Terrain",
    items: [
      { label: "Observations", icon: "eye", href: "/observations" }, // J19
      { label: "Diagnostics", icon: "leaf", href: "/diagnostics" }, // semaine 5
      { label: "Demandes d'aide", icon: "users", href: "/demandes-aide" }, // lot 7
      { label: "Conflits de saisie", icon: "layers", href: "/conflits" }, // lot 15
      { label: "Espace agronome", icon: "chart", href: "/agronomie" }, // J19
    ],
  },
  {
    title: "Organisation",
    items: [{ label: "Équipe", icon: "team", href: "/equipe" }],
  },
];

/** Espace de l'organisation PEST AI : agronomes qui valident diagnostics et base de connaissances. */
export const AGRONOMY_NAV: NavSection[] = [
  {
    title: "Mon travail",
    items: [
      { label: "Tableau de bord", icon: "home", href: "/agronome" },
      { label: "Diagnostics", icon: "leaf", href: "/diagnostics" },
      { label: "Surveillance", icon: "map", href: "/surveillance" },
    ],
  },
  {
    title: "Référentiels",
    items: [
      { label: "Base de connaissances", icon: "book", href: "/connaissances" },
      {
        label: "Itinéraires techniques",
        icon: "route",
        href: "/connaissances/itineraires",
      },
      {
        label: "Calendriers culturaux",
        icon: "calendar",
        href: "/connaissances/calendriers",
      },
      {
        label: "Rendements de référence",
        icon: "wheat",
        href: "/connaissances/rendements",
      },
      {
        label: "Seuils de sol",
        icon: "layers",
        href: "/connaissances/seuils-sol",
      }, // lot 16
      { label: "Doses de sol", icon: "book", href: "/connaissances/doses-sol" }, // lot 16b
      { label: "Communes", icon: "map", href: "/connaissances/communes" },
      {
        label: "Produits homologués",
        icon: "shield",
        href: "/connaissances/produits",
      },
    ],
  },
  {
    title: "Recherche",
    items: [
      { label: "Cas proposés", icon: "eye", href: "/recherche/cas" },
      {
        label: "Dossiers de recherche",
        icon: "scroll",
        href: "/recherche/dossiers",
      },
      { label: "Rapport", icon: "chart", href: "/recherche/rapport" },
    ],
  },
];

/** Console d'administration PEST AI. Les entrées sans lien sont planifiées dans le sprint en cours. */
export const ADMIN_NAV: NavSection[] = [
  {
    title: "Pilotage",
    items: [{ label: "Vue d'ensemble", icon: "home", href: "/admin" }],
  },
  {
    title: "Réseau",
    items: [
      {
        label: "Organisations",
        icon: "building",
        href: "/admin/organisations",
      },
      { label: "Producteurs", icon: "users", href: "/admin/producteurs" }, // lot 7
      { label: "Contrats", icon: "scroll", href: "/admin/contrats" }, // lot 21A
      { label: "Offres", icon: "layers", href: "/admin/offres" }, // lot 21A
      { label: "Programmes", icon: "layers" },
    ],
  },
  {
    title: "Équipes PEST AI",
    items: [
      { label: "Agents terrain", icon: "route", href: "/admin/agents" },
      { label: "Agronomes", icon: "wheat", href: "/admin/agronomes" },
      { label: "Utilisateurs", icon: "users" },
    ],
  },
  {
    title: "Agronomie",
    items: [
      { label: "Diagnostics", icon: "leaf", href: "/diagnostics" },
      { label: "Base de connaissances", icon: "book", href: "/connaissances" },
      {
        label: "Itinéraires techniques",
        icon: "route",
        href: "/connaissances/itineraires",
      },
      {
        label: "Calendriers culturaux",
        icon: "calendar",
        href: "/connaissances/calendriers",
      },
      {
        label: "Rendements de référence",
        icon: "wheat",
        href: "/connaissances/rendements",
      },
      {
        label: "Seuils de sol",
        icon: "layers",
        href: "/connaissances/seuils-sol",
      }, // lot 16
      { label: "Doses de sol", icon: "book", href: "/connaissances/doses-sol" }, // lot 16b
      { label: "Communes", icon: "map", href: "/connaissances/communes" },
      {
        label: "Produits homologués",
        icon: "shield",
        href: "/connaissances/produits",
      },
      { label: "Surveillance", icon: "map", href: "/surveillance" },
      { label: "Recherche", icon: "scroll", href: "/recherche/dossiers" },
    ],
  },
  {
    title: "Plateforme",
    items: [
      { label: "Consommation et coûts", icon: "chart", href: "/admin/couts" },
      { label: "Appareils", icon: "shield", href: "/admin/appareils" }, // lot 15
      { label: "SMS", icon: "mail", href: "/admin/sms" }, // lot 17
      { label: "Journal d'audit", icon: "scroll" },
    ],
  },
];
