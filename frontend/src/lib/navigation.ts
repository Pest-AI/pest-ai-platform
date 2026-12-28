/**
 * Navigation du Web OS, par espace (lot 23 : 4 à 6 entrées par profil, voir
 * « PEST-AI-OS-Lot23-Architecture-Web-OS » dans le projet).
 *
 * Chaque entrée de la barre latérale est une rubrique. Les pages qui ne sont plus dans la barre
 * restent accessibles : elles deviennent les onglets de leur rubrique (`tabs`), affichés en haut
 * de page. Une rubrique est active quand la page courante commence par l'un de ses `match`.
 * Une entrée sans `href` n'est pas encore livrée : elle s'affiche « Bientôt » et n'est pas cliquable.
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
  | "book"
  | "newspaper"
  | "radio"
  | "check"
  | "key"
  | "settings";

export type NavTab = { label: string; href: string };
export type NavItem = {
  label: string;
  icon: NavIcon;
  href?: string;
  /** Débuts d'adresse qui rattachent une page à la rubrique (par défaut : `href`). */
  match?: string[];
  /** Pages de la rubrique, en onglets. */
  tabs?: NavTab[];
};
export type NavSection = { title?: string; items: NavItem[] };

/** Entrée ajoutée à la navigation d'un agronome de coopérative : référentiel tenu par PEST AI. */
export const KNOWLEDGE_ITEM: NavItem = {
  label: "Référentiels",
  icon: "book",
  href: "/connaissances",
  match: ["/connaissances"],
};

export const KNOWLEDGE_TABS: NavTab[] = [
  { label: "Base de connaissances", href: "/connaissances" },
  // Lot 26C : fiches à valider, réparties entre agronomes.
  { label: "À valider", href: "/connaissances/a-valider" },
  // Lot 32 : variétés proposées par PEST AI, confirmées par les agronomes principaux.
  { label: "Variétés", href: "/connaissances/varietes" },
  { label: "Itinéraires", href: "/connaissances/itineraires" },
  { label: "Calendriers", href: "/connaissances/calendriers" },
  { label: "Rendements", href: "/connaissances/rendements" },
  { label: "Seuils de sol", href: "/connaissances/seuils-sol" },
  { label: "Doses de sol", href: "/connaissances/doses-sol" },
  { label: "Communes", href: "/connaissances/communes" },
  { label: "Produits homologués", href: "/connaissances/produits" },
  // Lot 44C : courbes de végétation et seuils des règles satellite.
  { label: "Satellite", href: "/connaissances/satellite" },
];

const RESEARCH_TABS: NavTab[] = [
  { label: "Cas proposés", href: "/recherche/cas" },
  { label: "Dossiers", href: "/recherche/dossiers" },
  { label: "Rapport", href: "/recherche/rapport" },
];

/** Espace coopérative (administrateur, gérant, agent, agronome de la coopérative). */
export const COOPERATIVE_NAV: NavSection[] = [
  {
    items: [
      { label: "Accueil", icon: "home", href: "/tableau-de-bord" },
      { label: "Carte", icon: "map", href: "/carte", match: ["/carte"] },
      {
        label: "Campagne",
        icon: "calendar",
        href: "/campagnes",
        match: ["/campagnes", "/cycles", "/itineraires"],
        tabs: [
          { label: "Campagnes", href: "/campagnes" },
          { label: "Cycles de culture", href: "/cycles" },
          { label: "Itinéraires", href: "/itineraires" },
        ],
      },
      {
        label: "Producteurs",
        icon: "users",
        href: "/producteurs",
        match: ["/producteurs", "/parcelles", "/sms"],
        tabs: [
          { label: "Producteurs", href: "/producteurs" },
          { label: "Parcelles et AgroID", href: "/parcelles" },
          { label: "SMS aux producteurs", href: "/sms" },
        ],
      },
      {
        label: "Suivi terrain",
        icon: "radio",
        href: "/suivi",
        match: [
          "/suivi",
          "/demandes-aide",
          "/diagnostics",
          "/observations",
          "/conflits",
          "/agronomie",
        ],
        tabs: [
          { label: "À traiter", href: "/suivi" },
          { label: "Demandes d'aide", href: "/demandes-aide" },
          { label: "Diagnostics", href: "/diagnostics" },
          { label: "Observations", href: "/observations" },
          { label: "Conflits de saisie", href: "/conflits" },
          { label: "Espace agronome", href: "/agronomie" },
        ],
      },
      {
        label: "Rapports",
        icon: "chart",
        href: "/rendements",
        match: ["/rendements"],
        tabs: [{ label: "Production attendue", href: "/rendements" }],
      },
    ],
  },
];

/** Espace de l'organisation PEST AI : agronomes qui valident diagnostics et référentiels. */
export const AGRONOMY_NAV: NavSection[] = [
  {
    items: [
      // Lot 30 : « Mon programme », calendrier des tâches confiées par les principaux.
      {
        label: "À faire",
        icon: "check",
        href: "/agronome",
        match: ["/agronome/programme", "/agronome/cultures", "/agronome/satellite"],
        tabs: [
          { label: "À faire", href: "/agronome" },
          // Lot 44C : constats du moteur satellite, à valider ou rejeter (mode observation).
          { label: "Alertes satellite", href: "/agronome/satellite" },
          // Lot 41 : l'agenda des tâches, et les cultures confiées (tout leur référentiel).
          { label: "Mon agenda", href: "/agronome/programme" },
          { label: "Mes cultures", href: "/agronome/cultures" },
        ],
      },
      // Lot 25C : carte de ses coopératives ; les foyers et alertes de zone restent dessous.
      {
        label: "Carte",
        icon: "map",
        href: "/agronome/carte",
        match: ["/agronome/carte", "/surveillance"],
      },
      // Lot 25A : coopératives dont il est l'agronome référent, et leurs campagnes.
      // Lot 25D : onglet « Conseils » (écrits pour les producteurs de ses coopératives) ; la
      // barre garde 6 entrées au plus.
      {
        label: "Mes coopératives",
        icon: "building",
        href: "/agronome/cooperatives",
        match: [
          "/agronome/cooperatives",
          "/agronome/conseils",
          "/agronome/equipe",
        ],
        tabs: [
          { label: "Coopératives", href: "/agronome/cooperatives" },
          { label: "Conseils", href: "/agronome/conseils" },
          // Lot 26B : équipe agronomique (réservée aux agronomes principaux).
          { label: "Équipe", href: "/agronome/equipe" },
        ],
      },
      {
        label: "Diagnostics",
        icon: "leaf",
        href: "/diagnostics",
        match: ["/diagnostics"],
      },
      {
        label: "Référentiels",
        icon: "book",
        href: "/connaissances",
        match: ["/connaissances"],
        tabs: KNOWLEDGE_TABS,
      },
      {
        label: "Recherche",
        icon: "scroll",
        href: "/recherche/dossiers",
        match: ["/recherche"],
        tabs: RESEARCH_TABS,
      },
    ],
  },
];

/**
 * Lot 43A : espace de l'organisation porteuse d'un programme (ONG, bailleur, institution).
 * Chiffres agrégés seulement (D-04). Les rubriques sans adresse arrivent aux lots 43B à 43D.
 */
export const ONG_NAV: NavSection[] = [
  {
    items: [
      { label: "Accueil", icon: "home", href: "/programme" },
      {
        label: "Cadre de résultats",
        icon: "chart",
        href: "/programme/cadre",
        match: ["/programme/cadre"],
      },
      {
        label: "Coopératives",
        icon: "building",
        href: "/programme/cooperatives",
        match: ["/programme/cooperatives"],
      },
      { label: "Carte", icon: "map" },
      {
        label: "Rapports bailleurs",
        icon: "scroll",
        href: "/programme/rapports",
        match: ["/programme/rapports"],
      },
    ],
  },
];

/** Console d'administration PEST AI. */
export const ADMIN_NAV: NavSection[] = [
  {
    items: [
      { label: "Accueil", icon: "home", href: "/admin" },
      // Lot 24D : carte de toutes les parcelles suivies par le réseau.
      { label: "Carte", icon: "map", href: "/admin/carte" },
      {
        label: "Organisations",
        icon: "building",
        href: "/admin/organisations",
        match: [
          "/admin/organisations",
          "/admin/repertoire",
          "/admin/demandes-site",
          "/admin/ressources",
          "/admin/producteurs",
          "/admin/campagnes-types",
        ],
        tabs: [
          { label: "Organisations", href: "/admin/organisations" },
          // Lot 29 : coopératives du registre (DRDR) à rencontrer, suivi de la prospection.
          { label: "Répertoire", href: "/admin/repertoire" },
          // Lot Site 4B : demandes de démo, messages et candidatures reçus par le site public.
          { label: "Demandes du site", href: "/admin/demandes-site" },
          // Lot Ressources : articles et actualités du site public (rédacteurs dans la page).
          { label: "Ressources du site", href: "/admin/ressources" },
          { label: "Producteurs", href: "/admin/producteurs" },
          // Lot 24E : campagnes de référence préparées par PEST AI, par zone et spéculation.
          { label: "Campagnes types", href: "/admin/campagnes-types" },
        ],
      },
      {
        label: "Utilisateurs et accès",
        icon: "key",
        href: "/admin/utilisateurs",
        match: [
          "/admin/utilisateurs",
          "/admin/agents",
          "/admin/agronomes",
          "/admin/programme",
          "/admin/appareils",
        ],
        tabs: [
          { label: "Toutes les personnes", href: "/admin/utilisateurs" },
          { label: "Agents terrain", href: "/admin/agents" },
          { label: "Agronomes et spécialités", href: "/admin/agronomes" },
          // Lot 31 : la console confie les tâches et tient le plan de démarrage.
          { label: "Programme de l'équipe", href: "/admin/programme" },
          { label: "Cultures confiées", href: "/admin/programme/cultures" },
          { label: "Appareils", href: "/admin/appareils" },
        ],
      },
      {
        label: "Offres et contrats",
        icon: "scroll",
        href: "/admin/contrats",
        match: ["/admin/contrats", "/admin/offres"],
        tabs: [
          { label: "Contrats", href: "/admin/contrats" },
          { label: "Offres", href: "/admin/offres" },
        ],
      },
      {
        label: "Agronomie",
        icon: "book",
        href: "/diagnostics",
        match: [
          "/diagnostics",
          "/connaissances",
          "/recherche",
          "/surveillance",
        ],
        tabs: [
          { label: "Diagnostics", href: "/diagnostics" },
          { label: "Référentiels", href: "/connaissances" },
          { label: "Recherche", href: "/recherche/dossiers" },
          { label: "Surveillance", href: "/surveillance" },
        ],
      },
    ],
  },
];

/**
 * Lot Ressources : console réduite d'un rédacteur du site (désigné par un super-admin, sans
 * rôle de plateforme). Il n'a accès qu'aux ressources du site public.
 */
export const EDITORIAL_NAV: NavSection[] = [
  {
    items: [
      {
        label: "Ressources du site",
        icon: "newspaper",
        href: "/admin/ressources",
        match: ["/admin/ressources"],
      },
    ],
  },
];

/** Bas de la barre de la console : réglages de la plateforme. */
export const ADMIN_SETTINGS: NavItem = {
  label: "Paramètres",
  icon: "settings",
  href: "/admin/couts",
  match: ["/admin/couts", "/admin/sms"],
  tabs: [
    { label: "Consommation et coûts", href: "/admin/couts" },
    { label: "SMS", href: "/admin/sms" },
  ],
};

/**
 * Une page appartient-elle à cette rubrique ? Sans `match`, seule l'adresse exacte compte
 * (l'Accueil de la console, `/admin`, ne doit pas prendre toutes les pages `/admin/…`).
 */
export function inItem(item: NavItem, path: string): boolean {
  if (!item.match) return item.href === path;
  return item.match.some((p) => path === p || path.startsWith(`${p}/`));
}

/** Rubrique de la page courante, ou `null` (notifications, équipe…). */
export function activeItem(
  nav: NavSection[],
  path: string,
  extra: NavItem[] = [],
): NavItem | null {
  for (const item of [...nav.flatMap((s) => s.items), ...extra])
    if (inItem(item, path)) return item;
  return null;
}

/** Onglet actif : celui dont l'adresse correspond le mieux à la page. */
export function activeTab(tabs: NavTab[], path: string): NavTab | null {
  let best: NavTab | null = null;
  for (const tab of tabs) {
    if (
      (path === tab.href || path.startsWith(`${tab.href}/`)) &&
      (!best || tab.href.length > best.href.length)
    )
      best = tab;
  }
  return best;
}

/**
 * Lot 33 : onglets affichés sous la barre du haut. Dans la console, les pages des référentiels
 * (« /connaissances/… ») montrent les onglets des référentiels (Variétés, Itinéraires,
 * Calendriers…) au lieu de ceux de la rubrique Agronomie, sinon ces pages restent introuvables.
 */
export function sectionTabs(
  item: NavItem | null | undefined,
  activeHref: string,
  console: boolean,
): NavTab[] | null {
  if (
    console &&
    (activeHref === "/connaissances" ||
      activeHref.startsWith("/connaissances/"))
  )
    return KNOWLEDGE_TABS;
  return item?.tabs && item.tabs.length > 1 ? item.tabs : null;
}
