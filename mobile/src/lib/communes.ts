/** Communes (lot 4) : liste officielle gardée sur le téléphone et recherche sans accents. */

export type Commune = {
  code: string;
  name: string;
  department: string;
  sector_label: string;
};

const normalize = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Filtre par nom de commune ou de département, sans accents ni majuscules. */
export function filterCommunes(list: Commune[], query: string): Commune[] {
  const q = normalize(query.trim());
  if (!q) return list;
  return list.filter(
    (c) => normalize(c.name).includes(q) || normalize(c.department).includes(q),
  );
}
