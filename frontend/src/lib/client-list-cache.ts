/**
 * Cache en mémoire côté client pour les listes paginées chargées par lots.
 *
 * Permet de conserver les éléments déjà récupérés lors de la navigation entre
 * routes dans un même onglet navigateur, afin d'éviter les requêtes redondantes.
 *
  Limites :
 * - Réinitialisé lors d'un rechargement complet de la page (F5).
 * - Non partagé entre plusieurs onglets navigateur.
 * - Doit être purgé à la déconnexion via {@link clearListCache} pour éviter
 *   qu'un autre compte ne voie les données en mémoire.
 */

/** Entrée stockée dans le cache pour une source paginée donnée. */
export type ListCacheEntry<T> = {
  /** Éléments déjà récupérés et accumulés (idéalement dédupliqués par `id`). */
  items: T[];
  /** Numéro de la dernière page chargée depuis le serveur (base 1). */
  lastServerPage: number;
  /** Nombre total d'éléments connu côté serveur (champ `count` de l'API). */
  totalCount: number;
};

// Stockage global au module, indexé par une clé unique (ex. "knowledge:issues" ou "userId:knowledge:issues").
const listCache = new Map<string, ListCacheEntry<unknown>>();

/**
 * Récupère l'entrée en cache associée à une clé.
 *
 * @typeParam T Type des éléments stockés dans la liste.
 * @param key Clé unique identifiant la ressource (ex. `"knowledge:issues"`).
 * @returns L'entrée en cache si elle existe, sinon `undefined`.
 */
export function getListCache<T>(key: string): ListCacheEntry<T> | undefined {
  return listCache.get(key) as ListCacheEntry<T> | undefined;
}

/**
 * Enregistre ou met à jour un lot de liste en cache.
 *
 * @typeParam T Type des éléments stockés dans la liste.
 * @param key Clé unique identifiant la ressource (ex. `"knowledge:issues"`).
 * @param entry État courant de la pagination et éléments déjà chargés.
 */
export function setListCache<T>(key: string, entry: ListCacheEntry<T>): void {
  listCache.set(key, entry);
}

/**
 * Vide intégralement le cache mémoire.
 *
 * À appeler impérativement lors de la déconnexion ou d'un changement de compte.
 */
export function clearListCache(): void {
  listCache.clear();
}
/**
 * Construit une clé de cache isolée par périmètre (ex. utilisateur ou espace actif).
 */
export function buildListCacheKey(scope: string, resource: string): string {
  return `${scope}:${resource}`;
}