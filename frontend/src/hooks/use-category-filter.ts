"use client";

import { useMemo, useState } from "react";

/**
 * Hook générique de filtrage par catégorie en mémoire.
 *
 * @param items        Liste complète déjà chargée (ex. depuis le Server Component)
 * @param getCategory  Fonction pure et stable qui extrait la clé de catégorie d'un élément
 * @param initialKey   Catégorie sélectionnée au départ ("" = tout afficher)
 */
export function useCategoryFilter<T, K extends string = string>(
  items: readonly T[],
  getCategory: (item: T) => K,
  initialKey: K | "" = "",
) {
  // État local de l'onglet actif : changer cet état ne déclenche aucune requête réseau
  const [activeKey, setActiveKey] = useState<K | "">(initialKey);

  // Calcule une seule fois le nombre d'éléments par catégorie sur la liste COMPLÈTE
  const counts = useMemo(() => {
    const map = {} as Record<K, number>;
    for (const item of items) {
      const key = getCategory(item);
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  }, [items, getCategory]);

  // Filtre la liste en mémoire selon l'onglet actif
  const filteredItems = useMemo(() => {
    if (!activeKey) return items;
    return items.filter((item) => getCategory(item) === activeKey);
  }, [items, getCategory, activeKey]);

  return {
    activeKey,
    setActiveKey,
    filteredItems,
    counts,
    totalCount: items.length,
  };
}
