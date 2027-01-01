"use client";

import { KeyRound, MailOpen, Phone, Search, ShieldOff, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Stat, StatRow } from "@/components/stat";
import { StatusPill } from "@/components/list-toolbar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { formatPhone } from "@/lib/phone";
import { managedByPestAi } from "@/lib/roles";
import { ROLE_LABELS, formatDate, primaryRoleLabel } from "@/lib/spaces";
import { cn } from "@/lib/utils";

import { MemberDialog } from "./member-dialog";

type Membership = components["schemas"]["Membership"];

const STATUS = {
  active: { label: "Actif", tone: "success" },
  invited: { label: "Invité", tone: "warning" },
  suspended: { label: "Suspendu", tone: "danger" },
  revoked: { label: "Retiré", tone: "neutral" },
} as const;

const TABS = [
  ["", "Tous"],
  ["active", "Actifs"],
  ["invited", "Invités"],
  ["suspended", "Suspendus"],
  ["revoked", "Retirés"],
] as const;

const UI_PAGE_SIZE = 50;
const GRID = "lg:grid-cols-[minmax(0,1.4fr)_180px_minmax(0,1.2fr)_minmax(0,0.8fr)_100px_84px]";

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function TeamClient({
  workspace,
  currentUserId,
  organizationName,
  isAdmin,
  canManage,
  initialTab,
  initialQuery,
  initialItems,
  initialTotal,
  initialHasMore,
}: {
  workspace: string;
  currentUserId: string;
  organizationName: string;
  isAdmin: boolean;
  canManage: boolean;
  initialTab: string;
  initialQuery: string;
  initialItems: Membership[];
  initialTotal: number;
  initialHasMore: boolean;
}) {


  const [items, setItems] = useState<Membership[]>(initialItems);
  const [totalCount, setTotalCount] = useState<number>(initialTotal);
  const [loadedPage, setLoadedPage] = useState<number>(1);
  const [hasMoreOnServer, setHasMoreOnServer] = useState<boolean>(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState(initialQuery);
  const [uiPage, setUiPage] = useState(1);

  const initialSeed = `${initialItems[0]?.id ?? "empty"}:${initialItems.length}:${initialTotal}:${initialHasMore}`;
  const [prevSeed, setPrevSeed] = useState(initialSeed);

  if (prevSeed !== initialSeed) {
    setPrevSeed(initialSeed);
    setItems(initialItems);
    setTotalCount(initialTotal);
    setLoadedPage(1);
    setHasMoreOnServer(initialHasMore);
  }

  // Keep URL query params in sync without triggering an SSR reload.
  useEffect(() => {
    const params = new URLSearchParams();
    if (tab) params.set("statut", tab);
    if (q.trim()) params.set("q", q.trim());
    const nextUrl = params.toString() ? `/equipe?${params.toString()}` : "/equipe";
    window.history.replaceState(null, "", nextUrl);
  }, [tab, q]);

  const count = (s: Membership["status"]) => items.filter((m) => m.status === s).length;
  const toActivate = items.filter((m) => m.status !== "revoked" && !m.user.account_activated).length;
  const tabCount = (key: string) =>
    key ? count(key as Membership["status"]) : items.length - count("revoked");

  const filteredItems = useMemo(() => {
    const needle = normalize(q.replace(/\s+/g, ""));
    return items
      .filter((m) => (tab ? m.status === tab : m.status !== "revoked"))
      .filter((m) => {
        if (!needle) return true;
        const hay = normalize(
          `${m.user.first_name}${m.user.last_name}${m.user.phone_number}`.replace(/\s+/g, ""),
        );
        return hay.includes(needle);
      });
  }, [items, tab, q]);

  const isFiltered = Boolean(tab || q.trim());
  const maxUiPage = Math.max(1, Math.ceil(filteredItems.length / UI_PAGE_SIZE));
  const safeUiPage = Math.min(uiPage, maxUiPage);
  const pageItems = filteredItems.slice((safeUiPage - 1) * UI_PAGE_SIZE, safeUiPage * UI_PAGE_SIZE);

  async function loadNextBatch() {
    if (loadingMore || !hasMoreOnServer) return false;
    setLoadingMore(true);
    setError(null);
    const nextPage = loadedPage + 1;
    try {
      // Uses your existing browser API route / proxy that attaches X-Workspace.
      const res = await fetch(`/api/v1/memberships/?page=${nextPage}`, {
        headers: { "X-Workspace": workspace },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: { results: Membership[]; count?: number; next?: string | null } = await res.json();

      const seen = new Set(items.map((m) => m.id));
      const merged = [...items, ...data.results.filter((m) => !seen.has(m.id))];
      const nextTotal = data.count ?? Math.max(totalCount, merged.length);
      const nextHasMore = Boolean(data.next);

      setItems(merged);
      setTotalCount(nextTotal);
      setLoadedPage(nextPage);
      setHasMoreOnServer(nextHasMore);

    } catch {
      setError("Impossible de charger la suite des membres. Vérifiez votre connexion.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleNext() {
    if (safeUiPage < maxUiPage) {
      setUiPage((p) => p + 1);
      return;
    }
    const loaded = await loadNextBatch();
    if (loaded){
      setUiPage((p) => p + 1);
    }
  }

  return (
    <>
      <StatRow>
        <Stat label="Membres actifs" icon={UsersRound} value={String(count("active"))} valueTone="success" hint={hasMoreOnServer ? "sur les chargés" : "accès ouvert"} hintTone={hasMoreOnServer ? "muted" : "success"} />
        <Stat label="Invitations" icon={MailOpen} iconTone="gold" value={String(count("invited"))} hint="en attente d'acceptation" />
        <Stat
          label="Comptes à activer"
          icon={KeyRound}
          iconTone="gold"
          value={String(toActivate)}
          valueTone={toActivate ? "warning" : "ink"}
          hint={toActivate ? "code à transmettre" : "tous activés"}
          hintTone={toActivate ? "warning" : "muted"}
        />
        <Stat label="Suspendus" icon={ShieldOff} iconTone="night" value={String(count("suspended"))} hint="sans suppression" />
      </StatRow>

      <div
        role="search"
        className="mt-5 flex flex-col gap-3 rounded-2xl bg-canvas p-3.5 shadow-card md:flex-row md:items-center md:justify-between"
      >
        <nav aria-label="Filtrer par statut" className="-mx-1 flex gap-1 overflow-x-auto rounded-xl bg-subtle p-1">
          {TABS.map(([key, label]) => {
            const active = key === tab;
            return (
              <button
                key={key || "tous"}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTab(key);
                  setUiPage(1);
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors",
                  active ? "bg-canvas text-forest shadow-card" : "text-muted hover:text-ink",
                )}
              >
                {label}
                <span className={cn("tabular font-mono text-[11px]", active ? "text-leaf" : "text-muted")}>
                  {tabCount(key)}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="relative w-full md:max-w-xs">
          <label htmlFor="team-q" className="sr-only">
            Rechercher un membre
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id="team-q"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setUiPage(1);
            }}
            placeholder="Rechercher par nom ou téléphone…"
            className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-[14px] placeholder:text-muted focus:border-leaf focus:bg-canvas focus:ring-2 focus:ring-leaf/15 focus:outline-none"
          />
        </div>
      </div>

      {/* Transparence sur la couverture du cache */}
      <p className="mt-2 text-[12.5px] text-muted">
        {items.length} membre{items.length > 1 ? "s" : ""} chargé{items.length > 1 ? "s" : ""} sur {totalCount}.
        {isFiltered && hasMoreOnServer
          ? " Les résultats filtrés peuvent être incomplets tant que toutes les pages ne sont pas chargées."
          : ""}
      </p>

      {error ? <p className="mt-2 text-[13px] text-danger">{error}</p> : null}

      <Card className="mt-4 overflow-hidden rounded-2xl">
        <div
          aria-hidden
          className={`hidden border-b border-line bg-surface px-5 py-3 text-[12px] font-semibold text-muted lg:grid ${GRID} lg:gap-4`}
        >
          <span>Membre</span>
          <span>Téléphone</span>
          <span>Rôle</span>
          <span>Statut</span>
          <span>Depuis</span>
          <span className="text-right">Actions</span>
        </div>

        {pageItems.length === 0 ? (
          <p className="px-6 py-12 text-center text-[14px] text-muted">
            Aucun membre dans cette vue
            {isFiltered && hasMoreOnServer ? (
              <>
                {" "}—{" "}
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={loadNextBatch}
                  className="font-semibold text-forest underline disabled:opacity-50"
                >
                  {loadingMore ? "chargement…" : "chargez la suite"}
                </button>
                .
              </>
            ) : (
              "."
            )}
          </p>
        ) : (
          <ul aria-label="Membres de l'organisation">
            {pageItems.map((m) => {
              const status = STATUS[m.status];
              const isSelf = m.user.id === currentUserId;
              return (
                <li
                  key={m.id}
                  className={cn(
                    `grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3.5 last:border-0 sm:px-5 ${GRID} lg:gap-4`,
                    m.status === "revoked" && "text-muted",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-full font-display text-[12px] font-bold",
                        m.roles.includes("organization_admin") ? "bg-night text-white" : "bg-brand-50 text-forest",
                      )}
                    >
                      {`${m.user.first_name.charAt(0)}${m.user.last_name.charAt(0)}`.toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold">
                        {m.user.first_name} {m.user.last_name}
                        {isSelf ? <span className="ml-1.5 text-[12px] font-normal text-muted">(vous)</span> : null}
                      </span>
                      <span className="block truncate text-[12px] text-muted">
                        {m.roles.length ? primaryRoleLabel(m.roles) : "Aucun rôle"}
                        {!m.user.account_activated && m.status !== "revoked" ? (
                          <span className="text-[#b07d00]"> · compte à activer</span>
                        ) : null}
                      </span>
                    </span>
                  </span>
                  <span className="hidden items-center gap-2 lg:flex">
                    <Phone className="size-4 shrink-0 text-leaf" aria-hidden />
                    <span className="tabular truncate font-mono text-[13px]">{formatPhone(m.user.phone_number)}</span>
                  </span>
                  <span className="col-start-1 row-start-2 flex flex-wrap items-center gap-1.5 pl-[52px] lg:col-start-auto lg:row-start-auto lg:pl-0">
                    {m.roles.map((r) => (
                      <Badge key={r} tone={r === "organization_admin" ? "dark" : "brand"} className="max-lg:hidden">
                        {ROLE_LABELS[r] ?? r}
                      </Badge>
                    ))}
                    <span className="lg:hidden">
                      <StatusPill tone={status.tone}>{status.label}</StatusPill>
                    </span>
                  </span>
                  <span className="hidden lg:block">
                    <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  </span>
                  <span className="tabular hidden font-mono text-[13px] text-muted lg:block">
                    {formatDate(m.joined_at ?? m.created_at)}
                  </span>
                  <span className="col-start-2 row-span-2 row-start-1 text-right lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                    {canManage && managedByPestAi(m.roles) ? (
                      <span
                        className="text-[13px] font-semibold text-muted"
                        title="Les agents terrain sont recrutés et affectés par PEST AI."
                      >
                        Géré par PEST AI
                      </span>
                    ) : canManage ? (
                      <MemberDialog
                        isAdmin={isAdmin}
                        isSelf={isSelf}
                        organization={organizationName}
                        member={{
                          id: m.id,
                          firstName: m.user.first_name,
                          lastName: m.user.last_name,
                          phone: m.user.phone_number,
                          roles: [...m.roles],
                          status: m.status,
                          accountActivated: m.user.account_activated,
                        }}
                      />
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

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
    </>
  );
}