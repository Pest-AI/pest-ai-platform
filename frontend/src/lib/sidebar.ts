/**
 * Lot 26F : barre latérale réduite (icônes seules) ou agrandie, au choix de l'utilisateur.
 * Le choix est gardé dans un cookie, lu côté serveur : la page arrive déjà dans le bon état,
 * sans saut à l'affichage. Écran large seulement ; le tiroir des petits écrans ne change pas.
 */
export const SIDEBAR_COOKIE = "pai_nav";
export const SIDEBAR_COLLAPSED = "collapsed";
/** Un an : c'est une préférence d'affichage, pas une donnée de session. */
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isCollapsed(value: string | undefined | null): boolean {
  return value === SIDEBAR_COLLAPSED;
}

/** Valeur du cookie à écrire pour l'état demandé. */
export function sidebarCookie(collapsed: boolean): string {
  const value = collapsed ? SIDEBAR_COLLAPSED : "expanded";
  return `${SIDEBAR_COOKIE}=${value}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
}
