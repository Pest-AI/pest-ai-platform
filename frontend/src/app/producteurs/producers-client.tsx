"use client";

import { ChevronRight, Download, Eye, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { StatusPill } from "@/components/list-toolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPhone } from "@/lib/phone";
import { RELATIONSHIP_LABELS, producerInitials } from "@/lib/producers";
import { formatDate } from "@/lib/spaces";

import { EmptyRegistry } from "./producer-dialogs";

// Grille partagée entre l'en-tête du tableau et chaque ligne
const GRID =
  "lg:grid-cols-[110px_minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_100px_96px_88px]";

// Options statiques des filtres côté client (valeur -> libellé affiché)
const FILTERS = {
  statut: [
    ["", "Statut : tous"],
    ["active", "Actifs"],
    ["inactive", "Inactifs"],
  ],
  relation: [
    ["", "Relation : toutes"],
    ["member", "Membres"],
    ["beneficiary", "Bénéficiaires"],
    ["client", "Clients"],
  ],
  sexe: [
    ["", "Sexe : tous"],
    ["female", "Femmes"],
    ["male", "Hommes"],
  ],
} as const;

const PAGE_SIZE = 50;

export type ProducerListItem = {
  id: string;
  first_name: string;
  last_name: string;
  producer_code?: string | null;
  sex?: string | null;
  status: string;
  locality_text?: string | null;
  phone_number?: string | null;
  assignment?: {
    membership_number?: string | null;
    relationship_type?: string | null;
    start_date: string;
  } | null;
};

/**
 * Liste interactive des producteurs avec filtrage en mémoire et bascule d'affichage.
 * Reçoit la liste complète une seule fois depuis le Server Component afin d'éviter
 * toute requête HTTP lors du filtrage.
 */
export function ProducersClient({
  producers,
  canCreate,
  proposedNumber,
  initial = {},
}: {
  producers: ProducerListItem[];
  canCreate: boolean;
  proposedNumber?: string;
  /** Filtres de départ lus dans l'adresse (?q=, ?statut=, ?relation=, ?sexe=, ?vue=). */
  initial?: { q?: string; status?: string; relationship?: string; sex?: string; view?: "tableau" | "cartes" };
}) {
  // États locaux : recherche, filtres et mode d'affichage (tableau ou cartes)
  const [q, setQ] = useState(initial.q ?? "");
  const [status, setStatus] = useState(initial.status ?? "");
  const [relationship, setRelationship] = useState(initial.relationship ?? "");
  const [sex, setSex] = useState(initial.sex ?? "");
  const [view, setView] = useState<"tableau" | "cartes">(initial.view ?? "tableau");
  const [page, setPage] = useState(1);
  const filtered = Boolean(q.trim() || status || relationship || sex);

  // Définir les handlers ici (accès direct aux setters de state)
  const handleQueryChange = (value: string) => {
    setQ(value);
    setPage(1);
  };

  const handleStatusChange = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const handleRelationshipChange = (value: string) => {
    setRelationship(value);
    setPage(1);
  };

  const handleSexChange = (value: string) => {
    setSex(value);
    setPage(1);
  };

  // Filtre la liste en mémoire à chaque changement de critère ou de recherche
  const visibleProducers = useMemo(() => {
    const query = q.trim().toLowerCase();
    return producers.filter((p) => {
      if (status && p.status !== status) return false;
      if (relationship && (p.assignment?.relationship_type ?? "member") !== relationship) {
        return false;
      }
      if (sex && p.sex !== sex) return false;
      if (!query) return true;

      // Recherche sur le nom, le village, le téléphone, le n° d'adhérent ou le code PRD
      return (
        `${p.first_name} ${p.last_name}`.toLowerCase().includes(query) ||
        (p.locality_text ?? "").toLowerCase().includes(query) ||
        (p.phone_number ?? "").toLowerCase().includes(query) ||
        (p.assignment?.membership_number ?? "").toLowerCase().includes(query) ||
        (p.producer_code ?? "").toLowerCase().includes(query)
      );
    });
  }, [producers, q, status, relationship, sex]);

  // Découpage en pages, en mémoire (aucune requête HTTP)
  const totalPages = Math.max(1, Math.ceil(visibleProducers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return visibleProducers.slice(start, start + PAGE_SIZE);
  }, [visibleProducers, safePage]);

  // Synchronise le lien d'export avec les filtres actifs
  const exportHref = useMemo(() => {
    const search = new URLSearchParams();
    if (q.trim()) search.set("q", q.trim());
    if (status) search.set("statut", status);
    if (relationship) search.set("relation", relationship);
    if (sex) search.set("sexe", sex);
    const qs = search.toString();
    return `/producteurs/export${qs ? `?${qs}` : ""}`;
  }, [q, status, relationship, sex]);

  const resetFilters = () => {
    setQ("");
    setStatus("");
    setRelationship("");
    setSex("");
    setPage(1);
  };

  const total = producers.length;
  const count = visibleProducers.length;

  return (
    <>
      {/* Barre de filtres (affichée uniquement s'il y a au moins un producteur) */}
      {total > 0 ? (
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-line bg-canvas p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={q}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Nom, village, téléphone, n° d'adhérent ou identifiant PRD…"
              className="h-10 min-w-[220px] flex-1 rounded-xl border border-line bg-surface px-3.5 text-[14px] outline-none transition-colors focus:border-forest/50"
            />
            <select
              aria-label="Statut"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
            >
              {FILTERS.statut.map(([val, label]) => (
                <option key={val || "all"} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Relation"
              value={relationship}
              onChange={(e) => handleRelationshipChange(e.target.value)}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
            >
              {FILTERS.relation.map(([val, label]) => (
                <option key={val || "all"} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Sexe"
              value={sex}
              onChange={(e) => handleSexChange(e.target.value)}
              className="h-10 rounded-xl border border-line bg-surface px-3 text-[13px] font-medium outline-none focus:border-forest/50"
            >
              {FILTERS.sexe.map(([val, label]) => (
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
            <span className="tabular font-mono">
              {count} sur {total} {total > 1 ? "producteurs" : "producteur"}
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
                  onClick={() => setView("tableau")}
                  className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    view === "tableau" ? "bg-canvas text-ink shadow-xs" : "text-muted hover:text-ink"
                  }`}
                >
                  Tableau
                </button>
                <button
                  type="button"
                  onClick={() => setView("cartes")}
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
      ) : null}

      {/* État vide : aucun résultat pour les filtres ou registre vide */}
      {visibleProducers.length === 0 ? (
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
          {paginatedProducers.map((p) => (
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
            {paginatedProducers.map((p) => (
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
    </>
  );
}
