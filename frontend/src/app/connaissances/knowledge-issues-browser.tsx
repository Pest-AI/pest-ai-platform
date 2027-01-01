"use client";

import { useRef, useState } from "react";
import { Search } from "lucide-react";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/list-toolbar";
import type { components } from "@/lib/api/schema";
import { ISSUE_TYPES, STATUS, STATUS_FILTERS } from "@/lib/knowledge-labels";
import { CultureSelect, type CropOption } from "./selection-culture";

// Réponse paginée de l'API : les résultats visibles, le total et les liens de pagination.
type IssuePage = components["schemas"]["PaginatedIssueListList"];
type Issue = components["schemas"]["IssueList"];

// Critères transmis à l'API, qui filtre la liste complète avant de renvoyer une page.
type Filters = {
  q: string;
  crop: string;
  zone: string;
  type: string;
  status: string;
  mine: boolean;
};

type Props = {
  // Données initiales préparées côté serveur.
  initialPage: IssuePage;
  initialPageNumber: number;
  initialFilters: Filters;
  total: number;
  // Référentiels reçus en propriétés et conservés tant que ce composant reste monté.
  zones: { code: string; name: string }[]; 
  crops: CropOption[];
};

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative inline-flex">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-9 cursor-pointer appearance-none rounded-xl border border-line bg-surface pr-8 pl-3 text-[13px] font-medium text-ink transition-colors hover:border-line-strong focus:border-leaf focus:outline-none"
      >
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </select>
      {/* Keep the same dropdown-chevron SVG used by AutoSubmitSelect here. */}
    </label>
  );
}
// Gère les filtres et la pagination de la liste sans recharger toute la page serveur.
export function KnowledgeIssuesBrowser({
  initialPage,
  initialPageNumber,
  initialFilters,
  total,
  zones,
  crops,
}: Props) {
  // La page initiale reste affichée jusqu'à la réception d'une nouvelle réponse.
  const [data, setData] = useState(initialPage);

  // Contient les filtres appliqués à la liste affichée.
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(initialPageNumber);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Permet d'annuler une requête si l'utilisateur en lance une autre avant sa réponse.
  const requestRef = useRef<AbortController | null>(null);

  // Demande à l'API une page correspondant aux filtres choisis.
  async function load(nextFilters: Filters, nextPage: number) {
    // Évite qu'une réponse d'une ancienne recherche remplace les résultats récents.
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;

    // Paramètres envoyés au proxy et transmis à l'API backend.    
    const apiParams = new URLSearchParams();
    if (nextFilters.q) apiParams.set("q", nextFilters.q);
    if (nextFilters.crop) apiParams.set("crop", nextFilters.crop);
    if (nextFilters.zone) apiParams.set("zone", nextFilters.zone);
    if (nextFilters.type) apiParams.set("type", nextFilters.type);
    if (nextFilters.status) apiParams.set("status", nextFilters.status);
    if (nextFilters.mine) apiParams.set("mine", "1");
    apiParams.set("page", String(nextPage));

    
    // Noms utilisés par page.tsx pour restaurer les filtres après actualisation.
    const pageParams = new URLSearchParams();
    if (nextFilters.q.trim()) pageParams.set("q", nextFilters.q.trim());
    if (nextFilters.crop) pageParams.set("culture", nextFilters.crop);
    if (nextFilters.zone) pageParams.set("zone", nextFilters.zone);
    if (nextFilters.type) pageParams.set("type", nextFilters.type);
    if (nextFilters.status) pageParams.set("statut", nextFilters.status);
    if (nextFilters.mine) pageParams.set("mes", "1");
    if (nextPage > 1) pageParams.set("page", String(nextPage));

    // Met à jour l'adresse sans déclencher une navigation du composant serveur.
    window.history.replaceState(
      null,
      "",
      `/connaissances${pageParams.size ? `?${pageParams}` : ""}`,
    );
    
    setFilters(nextFilters);
    setLoading(true);
    setError("");

    try {
      // La route Next.js relaie la demande à l'API ; seuls les résultats de la liste sont rechargés.
      const response = await fetch(`/api/connaissances/issues?${apiParams}`, {
        signal: controller.signal,
        cache: "no-store",
      });

      // Une réponse HTTP en erreur ne doit pas être traitée comme une liste valide.
      if (!response.ok) {
        throw new Error("Impossible de charger les problèmes.");
      }

      // L'API filtre tous les problèmes, puis renvoie uniquement la page demandée.
      const result = (await response.json()) as IssuePage;
      setData(result);
      setPage(nextPage);
    } catch (cause) {
      // L'annulation est attendue si une recherche plus récente a déjà été lancée.
      if (cause instanceof DOMException && cause.name === "AbortError") return;

      // En cas d'échec, la page déjà affichée reste en place et l'erreur est signalée.
      setError(cause instanceof Error ? cause.message : "Erreur inattendue.");
    } finally {
      // Seule la requête active peut retirer l'indicateur de chargement.
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  // Tout changement de filtre ramène à la première page des résultats correspondants.
  function updateFilter(key: keyof Filters, value: string | boolean) {
    const next = { ...filters, [key]: value } as Filters;
    void load(next, 1);
  }

  function resetFilters() {
    void load(
      { q: "", crop: "", zone: "", type: "", status: "", mine: false },
      1,
    );
  }

   const filtered = Boolean(
    filters.q.trim() ||
      filters.crop ||
      filters.zone ||
      filters.type ||
      filters.status ||
      filters.mine,
  );

  // Associe chaque code de zone à son libellé pour l'affichage dans le tableau.
  const zoneNames = Object.fromEntries(zones.map((zone) => [zone.code, zone.name]));

  return (
    <section aria-label="Problèmes">
      <form
        role="search"
        className="mt-5 space-y-3 rounded-2xl bg-canvas p-3.5 shadow-card"
        onSubmit={(event) => {
          event.preventDefault();
          void load(filters, 1);
        }}
      >
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="relative max-w-md flex-1">
            <label htmlFor="knowledge-issue-q" className="sr-only">
              Rechercher
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              id="knowledge-issue-q"
              value={filters.q}
              onChange={(event) =>
                setFilters({ ...filters, q: event.target.value })
              }
              placeholder="Nom, nom scientifique, nom local ou code…"
              className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-[14px] placeholder:text-muted focus:border-leaf focus:bg-canvas focus:ring-2 focus:ring-leaf/15 focus:outline-none"
            />
          </div>

          <span className="text-[13px] text-muted">
            <strong className="tabular font-mono font-semibold text-ink">
              {data.count}
            </strong>{" "}
            sur <span className="tabular font-mono">{total}</span> problèmes
            {loading ? " · Chargement…" : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <CultureSelect
            crops={crops}
            value={filters.crop}
            currentQuery={{
              q: filters.q || undefined,
              zone: filters.zone || undefined,
              type: filters.type || undefined,
              statut: filters.status || undefined,
              mes: filters.mine ? "1" : undefined,
            }}
            onSelect={(crop) => updateFilter("crop", crop ?? "")}
          />

          <FilterSelect
            label="Zone"
            value={filters.zone}
            options={[
              ["", "Zone : toutes"],
              ...zones.map((zone): [string, string] => [zone.code, zone.name]),
            ]}
            onChange={(value) => updateFilter("zone", value)}
          />

          <FilterSelect
            label="Type"
            value={filters.type}
            options={[["", "Type : tous"], ...Object.entries(ISSUE_TYPES)]}
            onChange={(value) => updateFilter("type", value)}
          />

          <FilterSelect
            label="Statut"
            value={filters.status}
            options={STATUS_FILTERS}
            onChange={(value) => updateFilter("status", value)}
          />

          <button
            type="button"
            aria-pressed={filters.mine}
            onClick={() => updateFilter("mine", !filters.mine)}
            className={
              filters.mine
                ? "inline-flex h-9 items-center rounded-xl bg-deep px-3 text-[13px] font-semibold text-white"
                : "inline-flex h-9 items-center rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold hover:border-line-strong"
            }
          >
            Mes cultures et zones
          </button>

          {filtered ? (
            <button
              type="button"
              onClick={resetFilters}
              className="text-[13px] font-bold text-forest hover:underline"
            >
              Effacer les filtres
            </button>
          ) : null}
        </div>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {data.results.length ? (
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
              {data.results.map((issue: Issue) => {
                const status = STATUS[issue.validation_status as keyof typeof STATUS];

                return (
                  <tr key={issue.id} className="group relative hover:bg-surface/70">
                    <td className="px-5 py-3">
                      <Link
                        href={`/connaissances/${issue.id}`}
                        className="font-semibold after:absolute after:inset-0 group-hover:text-forest"
                      >
                        {issue.name_fr}
                      </Link>
                      {issue.scientific_name ? (
                        <span className="block max-w-80 truncate text-[12.5px] text-muted italic">
                          {issue.scientific_name}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-muted">
                      {ISSUE_TYPES[issue.issue_type] ?? issue.issue_type}
                    </td>
                    <td className="px-3 py-3">
                      <span className="flex flex-wrap gap-1">
                        {issue.crops.map((crop) => (
                          <span
                            key={crop.id}
                            className="rounded-md bg-subtle px-2 py-0.5 text-[12.5px] font-semibold"
                          >
                            {crop.label}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[12.5px] text-muted">
                      {issue.zones.map((zone) => zoneNames[zone] ?? zone).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill tone={status?.tone ?? "neutral"}>
                        {status?.label ?? issue.validation_status}
                      </StatusPill>
                    </td>
                    <td className="tabular px-5 py-3 text-right font-mono text-[13px]">
                      {issue.to_review || 0}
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
            {filtered ? "Aucun problème pour ces filtres" : "Aucun problème pour le moment"}
          </p>
          <p className="mt-1 text-[14px] text-muted">
            {filtered
              ? "Retirez un filtre ou cherchez autrement."
              : "Ajoutez un problème ou chargez la base initiale."}
          </p>
        </Card>
      )}

      {data.previous || data.next ? (
        <nav aria-label="Pages" className="mt-4 flex justify-end gap-2 text-[13px]">
          {data.previous ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(filters, page - 1)}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card disabled:opacity-50"
            >
              Précédents
            </button>
          ) : null}
          {data.next ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(filters, page + 1)}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card disabled:opacity-50"
            >
              Suivants
            </button>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}