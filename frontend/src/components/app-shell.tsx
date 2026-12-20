import {
  Bell,
  BookOpen,
  Building2,
  CalendarRange,
  ChartColumn,
  CheckSquare,
  ChevronLeft,
  ChevronsUpDown,
  CircleHelp,
  Eye,
  Fingerprint,
  KeyRound,
  Layers,
  LayoutGrid,
  Leaf,
  Mail,
  Map,
  Radio,
  Route,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Users,
  UsersRound,
  Wheat,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type * as React from "react";
import { cookies } from "next/headers";
import { Suspense } from "react";

import { CampaignSwitcher } from "@/components/campaign-switcher";
import { MobileNav } from "@/components/mobile-nav";
import { SidebarToggle } from "@/components/sidebar-toggle";
import { UserMenu } from "@/components/user-menu";
import { getCampaignScope } from "@/lib/campaign";
import { getKnowledgeAccess } from "@/lib/knowledge";
import {
  ADMIN_NAV,
  ADMIN_SETTINGS,
  AGRONOMY_NAV,
  COOPERATIVE_NAV,
  KNOWLEDGE_ITEM,
  activeItem,
  activeTab,
  type NavIcon,
  type NavItem,
  type NavSection,
} from "@/lib/navigation";
import { getUrgentTodoCount } from "@/lib/agronomist-todo-server";
import { getUnreadCount } from "@/lib/notifications";
import { isCollapsed, SIDEBAR_COOKIE } from "@/lib/sidebar";
import { cn } from "@/lib/utils";

const ICONS: Record<NavIcon, React.ComponentType<{ className?: string }>> = {
  home: LayoutGrid,
  fingerprint: Fingerprint,
  users: Users,
  layers: Layers,
  calendar: CalendarRange,
  wheat: Wheat,
  route: Route,
  eye: Eye,
  leaf: Leaf,
  chart: ChartColumn,
  building: Building2,
  mail: Mail,
  shield: ShieldCheck,
  scroll: ScrollText,
  map: Map,
  team: UsersRound,
  book: BookOpen,
  radio: Radio,
  check: CheckSquare,
  key: KeyRound,
  settings: Settings,
};

/** Agronome de coopérative : les référentiels PEST AI s'ajoutent en dernière entrée. */
function withKnowledge(nav: NavSection[]): NavSection[] {
  if (nav.some((s) => s.items.some((i) => i.href === KNOWLEDGE_ITEM.href)))
    return nav;
  return nav.map((s, i) =>
    i === nav.length - 1 ? { ...s, items: [...s.items, KNOWLEDGE_ITEM] } : s,
  );
}

export type ShellUser = {
  firstName: string;
  lastName: string;
  roleLabel: string;
};
/** `pestAi` : espace de l'organisation PEST AI, celui des agronomes qui valident. */
export type ShellWorkspace = {
  name: string;
  roleLabel: string;
  initials: string;
  dark?: boolean;
  pestAi?: boolean;
};

export function initials(first: string, last: string) {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "?";
}

type CampaignScope = Awaited<ReturnType<typeof getCampaignScope>>;

/**
 * Lot 26F : classes de la barre réduite, appliquées seulement à la barre de l'écran large
 * (`rail`). Le tiroir des petits écrans est dans la même coquille : il garde son affichage.
 */
const RAIL = {
  center:
    "group-data-[nav=collapsed]/shell:justify-center group-data-[nav=collapsed]/shell:px-0",
  label: "group-data-[nav=collapsed]/shell:sr-only",
  hide: "group-data-[nav=collapsed]/shell:hidden",
  badge:
    "group-data-[nav=collapsed]/shell:absolute group-data-[nav=collapsed]/shell:top-1 group-data-[nav=collapsed]/shell:right-1 group-data-[nav=collapsed]/shell:min-w-4 group-data-[nav=collapsed]/shell:px-1 group-data-[nav=collapsed]/shell:text-[10px]",
  head: "group-data-[nav=collapsed]/shell:px-[18px]",
};

/** Une entrée de la barre : blanche quand elle est active, comme l'onglet actif de l'app. */
function NavLink({
  item,
  active,
  console,
  badge = 0,
  rail = false,
}: {
  item: NavItem;
  active: boolean;
  console: boolean;
  /** Lot 26E : pastille (choses urgentes de « À faire »). */
  badge?: number;
  /** Lot 26F : barre de l'écran large, qui peut être réduite aux icônes. */
  rail?: boolean;
}) {
  const Icon = ICONS[item.icon];
  if (!item.href) {
    return (
      <span
        aria-disabled="true"
        title={
          rail ? `${item.label} : bientôt disponible` : "Bientôt disponible"
        }
        className={cn(
          "flex h-11 cursor-default items-center gap-3 rounded-xl px-3 text-[14px] text-white/40",
          rail && RAIL.center,
        )}
      >
        <Icon className="size-[19px] shrink-0" />
        <span className={cn("flex-1 truncate", rail && RAIL.label)}>
          {item.label}
        </span>
        <span
          className={cn(
            "rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-white/55",
            rail && RAIL.hide,
          )}
        >
          Bientôt
        </span>
      </span>
    );
  }
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={rail ? item.label : undefined}
      className={cn(
        "relative flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors",
        rail && RAIL.center,
        active
          ? cn(
              "bg-white font-bold shadow-card",
              console ? "text-night" : "text-forest",
            )
          : cn(
              "font-medium text-white",
              console ? "hover:bg-white/[0.08]" : "hover:bg-brand-800",
            ),
      )}
    >
      <Icon
        className={cn(
          "size-[19px] shrink-0",
          active
            ? console
              ? "text-night"
              : "text-forest"
            : console
              ? "text-white/55"
              : "text-brand-200",
        )}
      />
      <span className={cn("flex-1 truncate", rail && RAIL.label)}>
        {item.label}
      </span>
      {badge ? (
        <span
          aria-label={`${badge} urgent${badge > 1 ? "s" : ""}`}
          className={cn(
            "tabular min-w-5 rounded-full bg-danger px-1.5 py-0.5 text-center font-mono text-[11px] leading-none font-bold text-white",
            rail && RAIL.badge,
          )}
        >
          {badge > 99 ? "99+" : badge}
        </span>
      ) : null}
    </Link>
  );
}

/** Barre latérale (maquette du lot 23), partagée par l'écran large et le tiroir mobile. */
function SidebarContent({
  nav,
  current,
  workspace,
  spaceLabel,
  campaign,
  console,
  badges = {},
  rail = false,
}: {
  nav: NavSection[];
  current: NavItem | null;
  workspace: ShellWorkspace;
  spaceLabel: string;
  campaign: CampaignScope | null;
  console: boolean;
  /** Pastilles par adresse de rubrique (lot 26E). */
  badges?: Record<string, number>;
  /** Lot 26F : barre de l'écran large, réductible aux icônes. */
  rail?: boolean;
}) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <div className={cn("flex h-[72px] items-center px-5", rail && RAIL.head)}>
        <Link
          href="/espaces"
          aria-label="Accueil PEST AI OS"
          className="flex min-w-0 items-center gap-3 rounded-xl"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-card">
            <Image
              src="/brand/pest-ai-mark.png"
              alt=""
              width={280}
              height={310}
              className="h-7 w-auto"
              priority
            />
          </span>
          <span className={cn("min-w-0", rail && RAIL.hide)}>
            <span className="block font-display text-[17px] leading-none font-bold text-white">
              PEST AI <span className="text-gold">OS</span>
            </span>
            <span
              className={cn(
                "mt-1 block truncate text-[12px] leading-none",
                console ? "text-white/55" : "text-brand-200",
              )}
            >
              {spaceLabel}
            </span>
          </span>
        </Link>
      </div>

      <div className="space-y-2 px-4 pb-4">
        <Link
          href="/espaces"
          title={
            rail ? `${workspace.name} : changer d'espace` : "Changer d'espace"
          }
          className={cn(
            "group flex items-center gap-2.5 rounded-xl px-3 py-2 transition-colors",
            rail && RAIL.center,
            console
              ? "bg-white/[0.07] hover:bg-white/[0.12]"
              : "bg-brand-800 hover:bg-brand-700",
          )}
        >
          <Building2
            className={cn(
              "size-4 shrink-0",
              console ? "text-white/55" : "text-brand-200",
            )}
            aria-hidden
          />
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[13px] font-semibold text-white",
              rail && RAIL.label,
            )}
          >
            {workspace.name}
          </span>
          <ChevronsUpDown
            className={cn(
              "size-4 shrink-0 text-white/45 group-hover:text-white/80",
              rail && RAIL.hide,
            )}
            aria-label="Changer d'espace"
          />
        </Link>
        {campaign && campaign.options.length ? (
          // Barre réduite : le choix de campagne revient quand on l'agrandit.
          <div className={cn(rail && RAIL.hide)}>
            <Suspense fallback={null}>
              <CampaignSwitcher
                options={campaign.options}
                selected={campaign.selected}
              />
            </Suspense>
          </div>
        ) : null}
      </div>

      <nav
        aria-label="Navigation principale"
        className="flex-1 overflow-y-auto px-4 pb-4"
      >
        <ul className="space-y-1">
          {nav
            .flatMap((s) => s.items)
            .map((item) => (
              <li key={item.label}>
                <NavLink
                  item={item}
                  active={item === current}
                  console={console}
                  badge={item.href ? badges[item.href] : 0}
                  rail={rail}
                />
              </li>
            ))}
        </ul>
      </nav>

      <div className="space-y-1 border-t border-white/10 p-4">
        {console ? (
          <NavLink
            item={ADMIN_SETTINGS}
            active={current === ADMIN_SETTINGS}
            console
            rail={rail}
          />
        ) : null}
        <a
          href="https://docs.pestai.africa"
          target="_blank"
          rel="noreferrer"
          title={rail ? "Aide et support" : undefined}
          className={cn(
            "flex h-11 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors hover:text-white",
            rail && RAIL.center,
            console
              ? "text-white/60 hover:bg-white/[0.08]"
              : "text-brand-200 hover:bg-brand-800",
          )}
        >
          <CircleHelp className="size-[19px] shrink-0" aria-hidden />
          <span className={cn(rail && RAIL.label)}>Aide et support</span>
        </a>
      </div>
    </div>
  );
}

/**
 * Coquille des espaces de travail (lot 23, dans l'esprit de l'app producteur).
 * Écran large : barre latérale vert très foncé (bleu nuit pour la console) avec 4 à 6 rubriques.
 * En haut de page : barre verte (recherche, notifications, profil) qui se prolonge par les onglets
 * de la rubrique et par l'en-tête de page (`PageHeader`), le tout arrondi en bas.
 * Petit écran : la barre latérale s'ouvre dans un tiroir.
 * `search` : recherche globale de la barre du haut (formulaire GET vers une page de liste).
 * `backdrop` : ancien visuel de la vue d'ensemble, plus affiché depuis le lot 23 (gardé pour compatibilité).
 */
export async function AppShell({
  nav,
  activeHref,
  workspace,
  user,
  spaceLabel,
  search = {
    action: "/producteurs",
    placeholder: "Rechercher un producteur, un village, un téléphone…",
  },
  layout = "page",
  children,
}: {
  nav: NavSection[];
  activeHref: string;
  workspace: ShellWorkspace;
  user: ShellUser;
  breadcrumbs: string[];
  backdrop?: React.ReactNode;
  spaceLabel?: string;
  search?: { action: string; placeholder: string } | null;
  /** `map` : la page est une carte sur toute la hauteur, sans en-tête vert ni marges (lot 23B). */
  layout?: "page" | "map";
  children: React.ReactNode;
}) {
  const label = spaceLabel ?? `Espace ${workspace.roleLabel}`;
  const console = nav === ADMIN_NAV;
  // Console d'administration : pas de campagne. Ailleurs : campagne choisie dans la barre latérale.
  const campaign = console ? null : await getCampaignScope();
  const coopTeam = nav === COOPERATIVE_NAV && !workspace.pestAi;
  // Espace PEST AI : navigation de l'agronome qui valide (pas de registre ni de campagnes).
  if (workspace.pestAi && nav === COOPERATIVE_NAV) nav = AGRONOMY_NAV;
  const agronomy = nav === AGRONOMY_NAV;
  // Agronome de coopérative : les référentiels PEST AI s'ajoutent à la barre.
  if (!console && (await getKnowledgeAccess()).can_view)
    nav = withKnowledge(nav);
  const unread = await getUnreadCount();
  // Lot 26E : pastille des choses urgentes sur « À faire » de l'agronome.
  const badges: Record<string, number> = agronomy
    ? { "/agronome": await getUrgentTodoCount() }
    : {};
  const current = activeItem(nav, activeHref, console ? [ADMIN_SETTINGS] : []);
  const tabs = current?.tabs && current.tabs.length > 1 ? current.tabs : null;
  const tab = tabs ? activeTab(tabs, activeHref) : null;
  // Lot 26F : barre réduite aux icônes si l'utilisateur l'a choisi (cookie lu ici : pas de saut).
  const collapsed = isCollapsed((await cookies()).get(SIDEBAR_COOKIE)?.value);
  const sidebarProps = {
    nav,
    current,
    workspace,
    spaceLabel: label,
    campaign,
    console,
    badges,
  };
  return (
    <div
      data-shell
      data-nav={collapsed ? "collapsed" : "expanded"}
      className="group/shell min-h-dvh lg:pl-64 lg:transition-[padding] lg:duration-200 lg:data-[nav=collapsed]:pl-[76px] motion-reduce:transition-none"
    >
      <aside
        id="app-sidebar"
        aria-label="Menu"
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden w-64 transition-[width] duration-200 group-data-[nav=collapsed]/shell:w-[76px] motion-reduce:transition-none lg:block",
          console ? "bg-night" : "bg-brand-900",
        )}
      >
        <SidebarContent {...sidebarProps} rail />
      </aside>

      <div className="@container relative overflow-x-clip">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 bg-brand-800 px-4 text-white sm:px-6 lg:px-8">
          <SidebarToggle initialCollapsed={collapsed} />
          <MobileNav dark={console}>
            <SidebarContent {...sidebarProps} />
          </MobileNav>
          <div className="flex min-w-0 flex-1">
            {search ? (
              <form
                action={search.action}
                role="search"
                className="relative hidden w-full max-w-lg md:block"
              >
                <label htmlFor="global-search" className="sr-only">
                  Recherche
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/60"
                  aria-hidden
                />
                <input
                  id="global-search"
                  name="q"
                  placeholder={search.placeholder}
                  className="h-10 w-full rounded-full border border-transparent bg-white/10 pr-4 pl-10 text-[14px] text-white transition-colors placeholder:text-white/60 hover:bg-white/[0.14] focus:border-white/30 focus:bg-white/[0.16] focus:outline-none"
                />
              </form>
            ) : null}
          </div>
          <Link
            href="/notifications"
            title="Notifications"
            aria-label={
              unread.unread
                ? `Notifications : ${unread.unread} non lue${unread.unread > 1 ? "s" : ""}`
                : "Notifications"
            }
            className="relative grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/[0.18]"
          >
            <Bell className="size-[18px]" aria-hidden />
            {unread.unread ? (
              <span
                aria-hidden
                className={cn(
                  "tabular absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 font-mono text-[11px] font-bold",
                  unread.urgent ? "bg-danger text-white" : "bg-gold text-deep",
                )}
              >
                {unread.unread > 99 ? "99+" : unread.unread}
              </span>
            ) : null}
          </Link>
          <UserMenu
            initials={initials(user.firstName, user.lastName)}
            name={`${user.firstName} ${user.lastName}`}
            roleLabel={user.roleLabel}
            workspaceName={workspace.name}
            links={
              coopTeam
                ? [{ label: "Équipe de la coopérative", href: "/equipe" }]
                : []
            }
          />
        </header>

        {layout === "map" ? (
          <main className="h-[calc(100dvh-4rem)]">{children}</main>
        ) : (
          <>
            {/* Prolongement vert de la barre du haut : onglets de la rubrique, arrondi en bas. */}
            <div className="rounded-b-[36px] bg-brand-800 px-4 pb-10 sm:px-6 lg:px-8">
              {tabs ? (
                <nav
                  aria-label={`Pages de la rubrique ${current?.label ?? ""}`}
                  className="mx-auto max-w-[1440px] group-data-[nav=collapsed]/shell:max-w-[1620px] pt-1"
                >
                  <ul className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-brand-900/45 p-1">
                    {tabs.map((t) => {
                      const active = t === tab;
                      return (
                        <li key={t.href} className="shrink-0">
                          <Link
                            href={t.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex h-9 items-center rounded-full px-4 text-[13.5px] whitespace-nowrap transition-colors",
                              active
                                ? "bg-white font-bold text-forest"
                                : "font-medium text-white/85 hover:bg-white/10 hover:text-white",
                            )}
                          >
                            {t.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>
              ) : null}
            </div>

            <main className="mx-auto w-full max-w-[1440px] group-data-[nav=collapsed]/shell:max-w-[1620px] px-4 pt-6 pb-10 sm:px-6 lg:px-8">
              {children}
            </main>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * En-tête de page : posé sur le prolongement vert de la barre du haut, dont il reprend la couleur
 * sur toute la largeur et l'arrondi du bas. Titre en police de la charte, actions à droite
 * (le bouton principal y passe en or, réservé à ce qui demande une action).
 */
export function PageHeader({
  back,
  overline,
  context,
  title,
  description,
  actions,
}: {
  /** Retour vers la page parente, en pastille au-dessus du titre (lot 23C). */
  back?: { href: string; label: string };
  overline?: string;
  context?: string;
  title: string;
  description?: string | React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        // 1. CORRIGER : arrondi et espacements verticaux plus doux sur mobile (rounded-b-[24px] -> sm:rounded-b-[36px], mb-4 -> sm:mb-6, pt-5 pb-6 -> sm:pt-6 sm:pb-9)
        "relative mx-[calc((100%-100cqw)/2)] -mt-16 mb-4 rounded-b-[24px] bg-brand-800 sm:mb-6 sm:rounded-b-[36px]",
        "px-[calc((100cqw-100%)/2)] pt-5 pb-6 sm:pt-6 sm:pb-9",
      )}
    >
      <div className="flex flex-col justify-between gap-3 sm:gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          {back ? (
            <Link
              href={back.href}
              // 2. CORRIGER : taille de texte responsive (text-[12px] sm:text-[13px]) et marge inférieure réduite sur mobile (mb-2.5 sm:mb-3)
              className="mb-2.5 inline-flex h-8 max-w-full items-center gap-1 rounded-full bg-white/10 pr-3 pl-2 text-[12px] font-semibold text-white transition-colors hover:bg-white/20 sm:mb-3 sm:pr-3.5 sm:text-[13px]"
            >
              <ChevronLeft className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{back.label}</span>
            </Link>
          ) : null}

          {overline ? (
            // 3. CORRIGER : taille de texte responsive (text-[11px] sm:text-[12px])
            <p className="inline-flex rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-bold text-gold sm:text-[12px]">
              {overline}
            </p>
          ) : null}

          {context ? (
            // 4. CORRIGER : line-clamp-2 sur mobile (au lieu de truncate qui coupe trop vite le nom de la coopérative + campagne) et truncate sur desktop, + taille responsive
            <p className="line-clamp-2 text-[12px] leading-snug text-brand-200 sm:truncate sm:text-[13px]">
              {context}
            </p>
          ) : null}

          <h1
            className={cn(
              // 5. CORRIGER : titre à 24px sur petit écran (au lieu de 28px qui passe sur 2-3 lignes), break-words pour les longs prénoms
              "text-[24px] leading-tight font-bold tracking-[-0.01em] break-words text-white sm:text-[32px] sm:leading-[40px] lg:text-[34px] lg:leading-[42px]",
              (overline || context) && "mt-1",
            )}
          >
            {title}
          </h1>

          {description ? (
            // 6. CORRIGER : taille de texte responsive pour la description
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-brand-200 sm:text-[14px]">
              {description}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div
            className={cn(
              "flex flex-wrap items-center gap-2",
              // Marqueurs or/vert du bandeau, sauf dans une fenêtre modale ouverte depuis le bandeau (lot 24C).
              "[&_.btn-primary:not(dialog_*)]:bg-gold [&_.btn-primary:not(dialog_*)]:text-deep [&_.btn-primary:not(dialog_*)]:shadow-none [&_.btn-primary:not(dialog_*):hover]:bg-[#f0b52a]",
              "[&_.btn-secondary:not(dialog_*)]:border-transparent [&_.btn-secondary:not(dialog_*)]:bg-brand-700 [&_.btn-secondary:not(dialog_*)]:text-white [&_.btn-secondary:not(dialog_*):hover]:bg-brand-600",
              "[&_.btn-ghost:not(dialog_*)]:text-white [&_.btn-ghost:not(dialog_*):hover]:bg-white/10",
            )}
          >
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Grille d'indicateurs (maquette AI Studio) : 2 colonnes sur mobile, 4 sur grand écran. */
export function StatRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
      {children}
    </div>
  );
}

const STAT_ICON_TONES = {
  brand: "bg-deep text-gold",
  gold: "bg-gold text-deep",
  night: "bg-subtle text-night",
} as const;

const STAT_VALUE_TONES = {
  ink: "text-ink",
  success: "text-leaf",
  warning: "text-[#b07d00]",
  forest: "text-forest",
} as const;

/** Indicateur : étiquette, chiffre (police à chasse fixe), précision, icône à droite. */
export function Stat({
  label,
  value,
  unit,
  hint,
  hintTone = "muted",
  valueTone = "ink",
  icon: Icon,
  iconTone = "brand",
  href,
  highlighted = false, // AJOUTER : prop pour mettre en avant certains indicateurs clés
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  hintTone?: "muted" | "success" | "warning";
  valueTone?: keyof typeof STAT_VALUE_TONES;
  icon?: React.ComponentType<{ className?: string }>;
  iconTone?: keyof typeof STAT_ICON_TONES;
  href?: string;
  highlighted?: boolean; // AJOUTER : type de la nouvelle prop
}) {
  const cls = cn(
    // CORRIGER : espacements responsives + retour tactile + style mis en avant si `highlighted` est vrai
    "flex h-full min-w-0 items-start justify-between gap-2 rounded-2xl bg-canvas p-3.5 shadow-card transition-all sm:gap-3 sm:p-5",
    highlighted && "bg-warning-bg/25 ring-2 ring-gold/80", // AJOUTER
    href && "hover:shadow-pop active:scale-[0.99]", // CORRIGER
  );
  const content = (
    <>
      <div className="min-w-0 flex-1 flex-col">
        {/* CORRIGER : taille de libellé responsive */}
        <p className="line-champ-2 min-h-[2rem] text-[13px] leading-4 font-bold text-muted sm:truncate sm:line-clamp-1 sm:text-[15px]">
          {label}
        </p>
        <p
          className={cn(
            // CORRIGER : chiffre responsive + mise en valeur visuelle quand `highlighted` est actif
            "tabular mt-2 font-mono text-[22px] leading-none font-semibold sm:text-[28px]",
            highlighted && "inline-block w-fit rounded-lg bg-gold/25 px-2 py-1 font-bold text-deep", // AJOUTER
            STAT_VALUE_TONES[valueTone],
          )}
        >
          {value}
          {unit && value !== "—" ? (
            <span className="ml-1 text-[13.5px] font-medium text-muted sm:text-[16px]"> {/* CORRIGER */}
              {unit}
            </span>
          ) : null}
        </p>
        {hint ? (
          <p
            className={cn(
              // CORRIGER : taille responsive pour `hint`
              "mt-2 text-[12.5px] leading-4 sm:truncate sm:text-[15px]",
              hintTone === "success" && "font-medium text-leaf",
              hintTone === "warning" && "font-semibold text-[#9a6b00]", // CORRIGER : contraste renforcé
              hintTone === "muted" && "text-muted",
            )}
          >
            {hint}
          </p>
        ) : null}
      </div>
      {Icon ? (
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-2xl sm:size-11", // CORRIGER : sm:size-11
            STAT_ICON_TONES[iconTone],
          )}
        >
          <Icon className="size-4.5 sm:size-5" aria-hidden /> {/* CORRIGER */}
        </span>
      ) : null}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  );
}
