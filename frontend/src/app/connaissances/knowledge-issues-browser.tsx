"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/list-toolbar";
import type { components } from "@/lib/api/schema";
import { ISSUE_TYPES, STATUS } from "@/lib/knowledge-labels";

type IssuePage = components["schemas"]["PaginatedIssueListList"];
type Issue = components["schemas"]["IssueList"];

type Filters = {
  q: string;
  crop: string;
  zone: string;
  type: string;
  status: string;
  mine: boolean;
};

type Props = {
  initialPage: IssuePage;
  initialFilters: Filters;
  zones: { code: string; name: string }[];
  crops: { code: string; name: string }[];
};

export function KnowledgeIssuesBrowser({
  initialPage,
  initialFilters,
  zones,
  crops,
}: Props) {
  const [data, setData] = useState(initialPage);
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef<AbortController | null>(null);

  async function load(nextFilters: Filters, nextPage: number) {
    // Annule la requête précédente si l'utilisateur change rapidement de filtre.
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;

    // Construit les paramètres envoyés au proxy Next.js.
    const params = new URLSearchParams();
    if (nextFilters.q) params.set("q", nextFilters.q);
    if (nextFilters.crop) params.set("crop", nextFilters.crop);
    if (nextFilters.zone) params.set("zone", nextFilters.zone);
    if (nextFilters.type) params.set("type", nextFilters.type);
    if (nextFilters.status) params.set("status", nextFilters.status);
    if (nextFilters.mine) params.set("mine", "1");
    if (nextPage > 1) params.set("page", String(nextPage));

    // Garde l'URL synchronisée sans recharger le composant serveur de la page.
    const pageUrl = new URLSearchParams(params);
    window.history.replaceState(
        null,
        "",
        `/connaissances${pageUrl.size ? `?${pageUrl}` : ""}`,
    );

    setLoading(true);
    setError("");

    try {
        // Seule la liste filtrée est demandée ; summary et zones restent en mémoire.
        const response = await fetch(`/api/connaissances/issues?${params}`, {
        signal: controller.signal,
        cache: "no-store",
        });

        if (!response.ok) {
        throw new Error("Impossible de charger les problèmes.");
        }

        // L'API applique les filtres à toute la base, puis renvoie la page demandée.
        const result = (await response.json()) as IssuePage;
        setData(result);
        setFilters(nextFilters);
        setPage(nextPage);
    } catch (cause) {
        // Une annulation est normale lors de changements rapides : on ne l'affiche pas comme erreur.
        if (cause instanceof DOMException && cause.name === "AbortError") return;

        // Conserve la page déjà affichée et indique explicitement l'échec.
        setError(cause instanceof Error ? cause.message : "Erreur inattendue.");
    } finally {
        // Une requête annulée ne doit pas effacer l'indicateur de chargement de la requête récente.
        if (!controller.signal.aborted) setLoading(false);
    }
}

  function updateFilter(key: keyof Filters, value: string | boolean) {
    const next = { ...filters, [key]: value } as Filters;
    void load(next, 1);
  }

  const zoneNames = Object.fromEntries(zones.map((zone) => [zone.code, zone.name]));

  return (
    <section aria-label="Problèmes">
      <form
        className="mt-5 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void load(filters, 1);
        }}
      >
        <label>
          <span className="sr-only">Rechercher un problème</span>
          <input
            value={filters.q}
            onChange={(event) => setFilters({ ...filters, q: event.target.value })}
            placeholder="Nom, nom scientifique, nom local ou code…"
          />
        </label>
        <button type="submit">Rechercher</button>

        <label>
          <span className="sr-only">Culture</span>
          <select
            value={filters.crop}
            onChange={(event) => updateFilter("crop", event.target.value)}
          >
            <option value="">Toutes les cultures</option>
            {crops.map((crop) => (
              <option key={crop.code} value={crop.code}>{crop.name}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Zone</span>
          <select
            value={filters.zone}
            onChange={(event) => updateFilter("zone", event.target.value)}
          >
            <option value="">Toutes les zones</option>
            {zones.map((zone) => (
              <option key={zone.code} value={zone.code}>{zone.name}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Type</span>
          <select
            value={filters.type}
            onChange={(event) => updateFilter("type", event.target.value)}
          >
            <option value="">Tous les types</option>
            {Object.entries(ISSUE_TYPES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Statut</span>
          <select
            value={filters.status}
            onChange={(event) => updateFilter("status", event.target.value)}
          >
            <option value="">Tous sauf retirés</option>
            <option value="to_review">Avec des éléments à valider</option>
            <option value="validated">Problème validé</option>
            <option value="draft">Problème à valider</option>
            <option value="retired">Retiré</option>
          </select>
        </label>

        <button
          type="button"
          aria-pressed={filters.mine}
          onClick={() => updateFilter("mine", !filters.mine)}
        >
          Mes cultures et zones
        </button>
      </form>

      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {loading ? "Chargement…" : `${data.count} problème(s)`}
      </p>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">{error}</p>
      ) : null}

      {data.results.length ? (
        <div className="mt-4 overflow-x-auto rounded-2xl bg-canvas shadow-card">
          <table className="w-full min-w-[820px] text-left text-[14px]">
            <thead>
              <tr>
                <th className="px-5 py-3">Problème</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Cultures</th>
                <th className="px-3 py-3">Zones</th>
                <th className="px-3 py-3">Statut</th>
                <th className="px-5 py-3 text-right">À valider</th>
              </tr>
            </thead>
            <tbody>
              {data.results.map((issue: Issue) => {
                const status = STATUS[issue.validation_status as keyof typeof STATUS];
                return (
                  <tr key={issue.id} className="border-t border-line">
                    <td className="px-5 py-3">
                      <Link href={`/connaissances/${issue.id}`} className="font-semibold">
                        {issue.name_fr}
                      </Link>
                      {issue.scientific_name ? (
                        <span className="block text-xs text-muted italic">{issue.scientific_name}</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-3">{ISSUE_TYPES[issue.issue_type] ?? issue.issue_type}</td>
                    <td className="px-3 py-3">
                      {issue.crops.map((crop) => crop.label).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-3">
                      {issue.zones.map((code) => zoneNames[code] ?? code).join(", ") || "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusPill tone={status?.tone ?? "neutral"}>
                        {status?.label ?? issue.validation_status}
                      </StatusPill>
                    </td>
                    <td className="px-5 py-3 text-right">{issue.to_review}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Card className="mt-4 p-8 text-center">
          Aucun problème ne correspond aux filtres.
        </Card>
      )}

      <nav aria-label="Pages" className="mt-4 flex justify-end gap-2">
        {data.previous ? (
          <button disabled={loading} onClick={() => void load(filters, page - 1)}>
            Précédents
          </button>
        ) : null}
        {data.next ? (
          <button disabled={loading} onClick={() => void load(filters, page + 1)}>
            Suivants
          </button>
        ) : null}
      </nav>
    </section>
  );
}