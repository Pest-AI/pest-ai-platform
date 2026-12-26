"use client";

/**
 * Liste interactive des problèmes de la base de connaissances (filtrage local
 * sur les lots déjà chargés, pagination tamponnée et cache mémoire de session).
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { ListToolbar, StatusPill } from "@/components/list-toolbar";
import { QueryFilterSelect } from "@/components/query-filter-select";
import { Card } from "@/components/ui/card";
import { getListCache, setListCache, buildListCacheKey } from "@/lib/client-list-cache";
import { ISSUE_TYPES, STATUS } from "@/lib/knowledge-labels";

// Clé partagée avec le cache mémoire pour éviter les re-téléchargements entre routes.
//const CACHE_KEY = "knowledge:issues";
// Taille d'une tranche affichée côté UI avant de déclencher un nouveau lot serveur.
const UI_PAGE_SIZE = 50;

export type KnowledgeIssueItem = {
  id: number | string;
  name_fr: string;
  scientific_name?: string | null;
  issue_type: string;
  validation_status: string;
  to_review?: number;
  crops: { id: number | string; label: string; code?: string }[];
  zones: string[];
};

const STATUS_FILTERS: [string, string][] = [
  ["", "Statut : tous sauf retirés"],
  ["to_review", "Avec des éléments à valider"],
  ["validated", "Problème validé"],
  ["draft", "Problème à valider"],
  ["retired", "Retiré"],
];

// Déduplique les lots successifs par identifiant (les entrées récentes écrasent les anciennes).
function mergeById(prev: KnowledgeIssueItem[], next: KnowledgeIssueItem[]) {
  const seen = new Map(prev.map((item) => [String(item.id), item]));
  for (const item of next) {
    seen.set(String(item.id), item);
  }
  return Array.from(seen.values());
}

export function KnowledgeIssuesClient({
  cacheScope,
  initialItems,
  initialTotalCount,
  zones,
  zoneName,
}: {
  cacheScope: string;
  initialItems: KnowledgeIssueItem[];
  initialTotalCount: number;
  zones: { code: string; name: string }[];
  zoneName: Record<string, string>;
}) {
  const sp = useSearchParams();
  const cacheKey = buildListCacheKey(cacheScope, "knowledge:issues");

  // Réutilise le cache de session si l'utilisateur a déjà chargé plus d'éléments que la page 1.
  const cached = getListCache<KnowledgeIssueItem>(cacheKey);
  const [items, setItems] = useState<KnowledgeIssueItem[]>(() => {
    if (cached && cached.items.length >= initialItems.length) {
      return cached.items;
    }
    setListCache(cacheKey, {
      items: initialItems,
      lastServerPage: 1,
      totalCount: initialTotalCount,
    });
    return initialItems;
  });
  const [lastServerPage, setLastServerPage] = useState(
    cached?.lastServerPage ?? 1,
  );
  const [totalCount, setTotalCount] = useState(
    cached?.totalCount ?? initialTotalCount,
  );
  const [uiPage, setUiPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);

  // Lecture des filtres actifs depuis l'URL (synchronisés en mode shallow par QueryFilterSelect).
  const q = (sp.get("q") ?? "").slice(0, 80);
  const crop = sp.get("culture") ?? "";
  const zone = sp.get("zone") ?? "";
  const type = sp.get("type") ?? "";
  const status = sp.get("statut") ?? "";
  const mine = sp.get("mes") === "1";

  const filtered = Boolean(q || crop || zone || type || status || mine);

  // Filtrage local uniquement sur les éléments déjà présents en mémoire.
  const filteredItems = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((i) => {
      if (crop && !i.crops.some((c) => String(c.code ?? c.id) === crop)) {
        return false;
      }
      if (zone && !i.zones.includes(zone)) return false;
      if (type && i.issue_type !== type) return false;
      if (status === "to_review" && !i.to_review) return false;
      if (status && status !== "to_review" && i.validation_status !== status) {
        return false;
      }
      if (query) {
        const hay = `${i.name_fr} ${i.scientific_name ?? ""}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [items, q, crop, zone, type, status]);

  const hasMoreOnServer = items.length < totalCount;
  const maxUiPage = Math.max(1, Math.ceil(filteredItems.length / UI_PAGE_SIZE));
  // Borne la page affichée si un filtre réduit le nombre de résultats.
  const safeUiPage = Math.min(uiPage, maxUiPage);
  const pageItems = filteredItems.slice(
    (safeUiPage - 1) * UI_PAGE_SIZE,
    safeUiPage * UI_PAGE_SIZE,
  );

  // Récupère la page serveur suivante, fusionne sans doublon et persiste dans le cache.
  async function loadNextBatch() {
    if (loadingMore || !hasMoreOnServer) return;
    setLoadingMore(true);
    try {
      const nextPage = lastServerPage + 1;
      const res = await fetch(`/api/v1/knowledge/issues/?page=${nextPage}`);
      if (!res.ok) return;
      const json = (await res.json()) as {
        count?: number;
        results?: KnowledgeIssueItem[];
      };
      const merged = mergeById(items, json.results ?? []);
      const nextTotal = json.count ?? totalCount;
      setItems(merged);
      setLastServerPage(nextPage);
      setTotalCount(nextTotal);
      setListCache(cacheKey, {
        items: merged,
        lastServerPage: nextPage,
        totalCount: nextTotal,
      });
    } finally {
      setLoadingMore(false);
    }
  }

  // Avance localement si le lot est déjà en mémoire, sinon charge le lot suivant.
  async function handleNext() {
    if (safeUiPage < maxUiPage) {
      setUiPage((p) => p + 1);
      return;
    }
    if (hasMoreOnServer) {
      await loadNextBatch();
      setUiPage((p) => p + 1);
    }
  }

  return (
    <section aria-label="Problèmes" className="mt-5">
      <ListToolbar
        action="/connaissances"
        q={q}
        placeholder="Nom, nom scientifique, nom local ou code…"
        count={filteredItems.length}
        total={totalCount}
        noun="problèmes"
        hidden={Object.fromEntries(
          Object.entries({ culture: crop, mes: mine ? "1" : "" }).filter(
            ([, v]) => v,
          ),
        )}
        filters={
          <>
            <QueryFilterSelect
              name="zone"
              label="Zone"
              value={zone}
              shallow
              options={[
                ["", "Zone : toutes"],
                ...zones.map((z): [string, string] => [z.code, z.name]),
              ]}
            />
            <QueryFilterSelect
              name="type"
              label="Type"
              value={type}
              shallow
              options={[["", "Type : tous"], ...Object.entries(ISSUE_TYPES)]}
            />
            <QueryFilterSelect
              name="statut"
              label="Statut"
              value={status}
              shallow
              options={STATUS_FILTERS}
            />
            {filtered ? (
              <Link
                href="/connaissances"
                className="text-[13px] font-bold text-forest hover:underline"
              >
                Effacer les filtres
              </Link>
            ) : null}
          </>
        }
      />

      {/* Transparence sur la couverture du cache quand un filtre est actif. */}
      <p className="mt-2 text-[12.5px] text-muted">
        {items.length} éléments chargés sur {totalCount}.
        {filtered && hasMoreOnServer
          ? " Les résultats filtrés peuvent être incomplets tant que toutes les pages ne sont pas chargées."
          : ""}
      </p>

      {pageItems.length ? (
        <div className="mt-4 overflow-x-auto rounded-2xl bg-canvas shadow-card">
          <table className="w-full min-w-[820px] text-left text-[14px]">
            <thead>
              <tr className="border-b border-line text-[12px] font-bold text-muted">
                <th scope="col" className="px-5 py-3">Problème</th>
                <th scope="col" className="px-3 py-3">Type</th>
                <th scope="col" className="px-3 py-3">Cultures</th>
                <th scope="col" className="px-3 py-3">Zones</th>
                <th scope="col" className="px-3 py-3">Statut</th>
                <th scope="col" className="px-5 py-3 text-right">À valider</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {pageItems.map((i) => {
                const st = STATUS[i.validation_status as keyof typeof STATUS];
                return (
                  <tr key={i.id} className="group relative hover:bg-surface/70">
                    <td className="px-5 py-3">
                      <Link
                        href={`/connaissances/${i.id}`}
                        className="font-semibold after:absolute after:inset-0 group-hover:text-forest"
                      >
                        {i.name_fr}
                      </Link>
                      {i.scientific_name ? (
                        <span className="block max-w-80 truncate text-[12.5px] text-muted italic">
                          {i.scientific_name}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-muted">
                      {ISSUE_TYPES[i.issue_type as keyof typeof ISSUE_TYPES] ?? i.issue_type}
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex flex-wrap gap-1">
                        {i.crops.map((c) => (
                          <span
                            key={c.id}
                            className="rounded-md bg-subtle px-2 py-0.5 text-[12.5px] font-semibold"
                          >
                            {c.label}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-muted">
                      {i.zones.map((z) => zoneName[z] ?? z).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill tone={st?.tone ?? "neutral"}>
                        {st?.label ?? i.validation_status}
                      </StatusPill>
                    </td>
                    <td className="tabular px-5 py-3 text-right font-mono text-[13px]">
                      {i.to_review ? (
                        <span className="font-semibold text-[#8a5a00]">
                          {i.to_review}
                        </span>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Card className="mt-4 grid place-items-center px-6 py-14 text-center">
          <p className="text-[17px] font-bold">
            {filtered
              ? "Aucun problème pour ces filtres"
              : "Aucun problème pour le moment"}
          </p>
          <p className="mt-1 text-[14px] text-muted">
            {filtered
              ? "Retirez un filtre ou chargez la suite."
              : "Ajoutez un problème ou chargez la base initiale."}
          </p>
        </Card>
      )}

      {safeUiPage > 1 || safeUiPage < maxUiPage || hasMoreOnServer ? (
        <nav aria-label="Pages" className="mt-4 flex justify-end gap-2 text-[13px]">
          {safeUiPage > 1 ? (
            <button
              type="button"
              onClick={() => setUiPage((p) => Math.max(1, p - 1))}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card"
            >
              Précédents
            </button>
          ) : null}
          {safeUiPage < maxUiPage || hasMoreOnServer ? (
            <button
              type="button"
              disabled={loadingMore}
              onClick={handleNext}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card disabled:opacity-50"
            >
              {loadingMore ? "Chargement…" : "Suivants"}
            </button>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}