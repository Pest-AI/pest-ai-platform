"use client";

import { ChevronRight, Download, Eye, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useEffect, useRef } from "react";

import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPhone } from "@/lib/phone";
import { RELATIONSHIP_LABELS, producerInitials, SEX_LABELS } from "@/lib/producers";
import { formatDate } from "@/lib/spaces";

import { EmptyRegistry } from "./producer-dialogs";
import type { components } from "@/lib/api/schema";

type ProducerPage = components["schemas"]["PaginatedProducerList"];
type Producer = components["schemas"]["Producer"];

// Grille partagée entre l'en-tête du tableau et chaque ligne
const GRID =
  "lg:grid-cols-[110px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_100px_96px_88px]";

type Filters = {
  q: string;
  status: string;
  relationship: string;
  sex: string;
};

type Props = {
  initialPage: ProducerPage;
  initialPageNumber: number;
  canCreate: boolean;
  proposedNumber?: string;
  initial: Filters & { view?: "tableau" | "cartes" };
};

const STATUS_FILTERS = [
  ["", "Statut : tous"],
  ["active", "Actifs"],
  ["inactive", "Inactifs"],
] as const;

const RELATIONSHIP_FILTERS = [
  ["", "Relation : toutes"],
  ...Object.entries(RELATIONSHIP_LABELS),
] as const;

const SEX_FILTERS = [
  ["", "Sexe : tous"],
  ...Object.entries(SEX_LABELS).filter(([value]) => value !== "unspecified"),
] as const;


/**
 * Liste interactive des producteurs avec filtrage en mémoire et bascule d'affichage.
 * Reçoit la liste complète une seule fois depuis le Server Component afin d'éviter
 * toute requête HTTP lors du filtrage.
 */
export function ProducersClient({
  initialPage,
  initialPageNumber,
  canCreate,
  proposedNumber,
  initial,
}: Props) {

  const [data, setData] = useState(initialPage);
  const [page, setPage] = useState(initialPageNumber)
  const [filters, setFilters] = useState<Filters>({
    q: initial.q,
    status: initial.status,
    relationship: initial.relationship,
    sex: initial.sex,
  });
  
  const [view, setView] = useState<"tableau" | "cartes">(initial.view ?? "tableau");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const requestRef = useRef<AbortController | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      requestRef.current?.abort();
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  async function load(nextFilters: Filters, nextPage: number) {
    requestRef.current?.abort();
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    const controller = new AbortController();
    requestRef.current = controller;
    
    const apiParams = new URLSearchParams();
    if (nextFilters.q.trim()) apiParams.set("q", nextFilters.q.trim());
    if (nextFilters.status.trim()) apiParams.set("status", nextFilters.status);
    if (nextFilters.relationship){
      apiParams.set("relationship", nextFilters.relationship.trim());
    }
    if (nextFilters.sex) apiParams.set("sex", nextFilters.sex);
    apiParams.set("page", String(nextPage));

    const urlParams = new URLSearchParams();
    if (nextFilters.q.trim()) urlParams.set("q", nextFilters.q.trim());
    if (nextFilters.status.trim()) urlParams.set("statut", nextFilters.status);
    if (nextFilters.relationship){
      urlParams.set("relation", nextFilters.relationship.trim());
    }
    if (nextFilters.sex) urlParams.set("sexe", nextFilters.sex);
    if (view === "cartes") urlParams.set("vue", "cartes");
    if (nextPage > 1) urlParams.set("page", String(nextPage));

    window.history.replaceState(
      null,
      "",
      `/producteurs${urlParams.size ? `?${urlParams}` : ""}`,
    );

    setFilters(nextFilters);
    setLoading(true);
    setError("");

    try {
      const response = await fetch (`/api/producteurs?${apiParams}`, {
        signal: controller.signal,
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Impossible de charger les producteurs");
      }

      const result = (await response.json()) as ProducerPage;
      setData(result);
      setPage(nextPage)
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError(
        cause instanceof Error ? cause.message : "Erreur inattendue.",
      );
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function updateFilter(key: keyof Filters, value: string) {
    const nextFilters = {...filters, [key]: value};
    void load(nextFilters, 1);
  }

  function handleSearchChange(value: string) {
    const nextFilters = { ...filters, q: value };
    setFilters(nextFilters);

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      void load(nextFilters, 1);
    }, 300);
  }

  function resetFilters() {
    void load(
      { q: "", status: "", relationship: "", sex: "" },
      1,
    );
  }

  function updateView(nextView: "tableau" | "cartes") {
    setView(nextView);

    const urlParams = new URLSearchParams(window.location.search);
    if (nextView === "cartes") {
      urlParams.set("vue", "cartes");
    } else {
      urlParams.delete("vue");
    }

    window.history.replaceState(
      null,
      "",
      `/producteurs${urlParams.size ? `?${urlParams}` : ""}`,
    );
  }

  const exportHref = useMemo(() => {
    const search = new URLSearchParams();
    if (filters.q.trim()) search.set("q", filters.q.trim());
    if (filters.status) search.set("statut", filters.status);
    if (filters.relationship) search.set("relation", filters.relationship);
    if (filters.sex) search.set("sexe", filters.sex);

    const query = search.toString();
    return `/producteurs/export${query ? `?${query}` : ""}`;
  }, [filters]);

  const filtered = Boolean(
    filters.q.trim() ||
      filters.status ||
      filters.relationship ||
      filters.sex,
  );

  return (
    <>
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-canvas p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={filters.q}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Nom, village, téléphone, n° d'adhérent ou identifiant PRD…"
            className="h-10 min-w-[220px] flex-1 rounded-xl border border-line bg-surface px-3.5 text-[14px] outline-none transition-colors focus:border-forest/50"
          />
          <select
            aria-label="Statut"
            value={filters.status}
            onChange={(e) => updateFilter("status", e.target.value)}
            className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
          >
            {STATUS_FILTERS.map(([val, label]) => (
              <option key={val || "all"} value={val}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Relation"
            value={filters.relationship}
            onChange={(e) => updateFilter("relationship", e.target.value)}
            className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
          >
            {RELATIONSHIP_FILTERS.map(([val, label]) => (
              <option key={val || "all"} value={val}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Sexe"
            value={filters.sex}
            onChange={(e) => updateFilter("sex",e.target.value)}
            className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
          >
            {SEX_FILTERS.map(([val, label]) => (
              <option key={val || "all"} value={val}>
                {label}
              </option>
            ))}
          </select>
          {filtered ? (
            <button
              type="button"
              onClick={resetFilters}
              className="ml-1 text-[13px] font-semibold text-brand-700 hover:underline"
            >
              Réinitialiser
            </button>
          ) : null}
        </div>

        {/* Compteur, export et sélecteur tableau / cartes */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
          <span className="tabular font-mono"  aria-live="polite">
             {loading
              ? "Chargement…"
              : `${data.count} ${data.count === 1 ? "producteur" : "producteurs"}`}
          </span>
          <div className="flex items-center gap-2">
            <Button asChild variant="secondary" size="sm" className="rounded-lg">
              <a href={exportHref}>
                <Download aria-hidden />
                Exporter
              </a>
            </Button>
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5">
              <button
                type="button"
                onClick={() => updateView("tableau")}
                className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  view === "tableau" ? "bg-canvas text-ink shadow-xs" : "text-muted hover:text-ink"
                }`}
              >
                Tableau
              </button>
              <button
                type="button"
                onClick={() => updateView("cartes")}
                className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  view === "cartes" ? "bg-canvas text-ink shadow-xs" : "text-muted hover:text-ink"
                }`}
              >
                Cartes
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {/* État vide : aucun résultat pour les filtres ou registre vide */}
      {data.results.length === 0 ? (
        <Card className="mt-4 rounded-2xl">
          {filtered ? (
            <div className="px-6 py-14 text-center">
              <p className="font-display text-[16px] font-semibold">Aucun producteur ne correspond</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 inline-block text-[14px] font-medium text-brand-700 hover:underline"
              >
                Effacer les filtres
              </button>
            </div>
          ) : (
            <EmptyRegistry canCreate={canCreate} proposedNumber={proposedNumber} />
          )}
        </Card>
      ) : view === "cartes" ? (
        /* Vue en cartes */
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.results.map((p) => (
            <li key={p.id}>
              <Link
                href={`/producteurs/${p.id}`}
                className="group flex h-full flex-col rounded-2xl bg-canvas p-4 shadow-card transition-shadow hover:shadow-pop"
              >
                <span className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-[13px] font-bold text-forest">
                    {producerInitials(p.first_name, p.last_name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">
                      {p.first_name} {p.last_name}
                    </span>
                    <span className="block font-mono text-[12px] font-semibold text-forest">
                      {p.assignment?.membership_number || "Sans n° d'adhérent"}
                    </span>
                  </span>
                  <StatusPill tone={p.status === "active" ? "success" : "neutral"}>
                    {p.status === "active" ? "Actif" : "Inactif"}
                  </StatusPill>
                </span>
                <span className="mt-4 grid gap-1.5 text-[13px] text-muted">
                  <span className="flex items-center gap-2">
                    <MapPin className="size-4" aria-hidden />
                    {p.locality_text || "Village non renseigné"}
                  </span>
                  <span className="flex items-center gap-2">
                    <Phone className="size-4" aria-hidden />
                    <span className="tabular font-mono">
                      {p.phone_number ? formatPhone(p.phone_number) : "Sans téléphone"}
                    </span>
                  </span>
                </span>
                <span className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[12px] text-muted">
                  <span>
                    {RELATIONSHIP_LABELS[p.assignment?.relationship_type ?? "member"]} depuis le{" "}
                    {p.assignment ? formatDate(p.assignment.start_date) : "—"}
                  </span>
                  <ChevronRight className="size-4 text-ink/50 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        /* Vue en tableau (adaptée aux petits écrans) */
        <Card className="mt-4 overflow-hidden rounded-2xl">
          <div
            aria-hidden
            className={`hidden border-b border-line bg-surface px-5 py-3 text-[12px] font-semibold text-muted lg:grid ${GRID} lg:gap-4`}
          >
            <span>N° adhérent</span>
            <span>Producteur</span>
            <span>Téléphone</span>
            <span>Village ou commune</span>
            <span>Depuis</span>
            <span>Statut</span>
            <span className="text-right">Actions</span>
          </div>
          <ul aria-label="Producteurs">
            {data.results.map((p : Producer) => (
              <li
                key={p.id}
                className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3.5 last:border-0 sm:px-5 ${GRID} lg:gap-4`}
              >
                <span className="hidden font-mono text-[13px] font-semibold text-forest lg:block">
                  {p.assignment?.membership_number || <span className="font-sans font-normal text-muted">—</span>}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-brand-50 font-display text-[12px] font-bold text-forest">
                    {producerInitials(p.first_name, p.last_name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">
                      {p.first_name} {p.last_name}
                    </span>
                    <span className="block truncate text-[12px] text-muted">
                      {RELATIONSHIP_LABELS[p.assignment?.relationship_type ?? "member"]}
                      {/* Infos complémentaires visibles uniquement sous le breakpoint lg */}
                      <span className="lg:hidden">
                        {p.locality_text ? ` · ${p.locality_text}` : ""}
                        {p.assignment?.membership_number ? ` · ${p.assignment.membership_number}` : ""}
                      </span>
                    </span>
                  </span>
                </span>
                <span className="hidden items-center gap-2 lg:flex">
                  {p.phone_number ? (
                    <>
                      <Phone className="size-4 shrink-0 text-leaf" aria-hidden />
                      <span className="tabular truncate font-mono text-[13px]">{formatPhone(p.phone_number)}</span>
                    </>
                  ) : (
                    <span className="text-[13px] text-muted">—</span>
                  )}
                </span>
                <span className="hidden truncate text-[14px] lg:block">
                  {p.locality_text || <span className="text-muted">—</span>}
                </span>
                <span className="tabular hidden font-mono text-[13px] text-muted lg:block">
                  {p.assignment ? formatDate(p.assignment.start_date) : "—"}
                </span>
                <span className="hidden lg:block">
                  <StatusPill tone={p.status === "active" ? "success" : "neutral"}>
                    {p.status === "active" ? "Actif" : "Inactif"}
                  </StatusPill>
                </span>
                <span className="col-start-2 row-start-1 text-right lg:col-start-auto lg:row-start-auto">
                  <Button asChild variant="secondary" size="sm" className="rounded-lg">
                    <Link href={`/producteurs/${p.id}`}>
                      <Eye aria-hidden />
                      Profil
                    </Link>
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {data.previous || data.next ? (
        <nav
          aria-label="Pages"
          className="mt-4 flex justify-end gap-2 text-[13px]"
        >
          {data.previous ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(filters, page - 1)}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card disabled:opacity-50"
            >
              Précédent
            </button>
          ) : null}

          {data.next ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(filters, page + 1)}
              className="rounded-xl bg-canvas px-3 py-1.5 font-semibold shadow-card disabled:opacity-50"
            >
              Suivant
            </button>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
