/**
 * Données de l'espace actif, avec ou sans réseau : nom, droits, parcelles (copie locale d'abord,
 * puis mise à jour si elle date de plus de 10 minutes), et copies utiles au terrain
 * (producteurs, listes des formulaires). Partagé par l'accueil et l'onglet Parcelles.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, NetworkError, SessionExpiredError } from "./api";
import { api } from "./client";
import { loadCropReferentials, syncProducers } from "./field-data";
import { useOnline } from "./network";
import { cachedGet, cachedOnly } from "./offline-cache";
import { useOutbox } from "./outbox";
import { type ParcelSnapshot, isStale, loadSnapshot, syncParcels } from "./parcel-cache";
import { useSession } from "./session";
import type { Organization, WorkspaceContext } from "./types";

const PULL_EVERY_MS = 2 * 60_000;

export function useSpaceData() {
  const { workspace, expire } = useSession();
  const online = useOnline();
  const [org, setOrg] = useState<Organization | null>(null);
  const [canView, setCanView] = useState<boolean | null>(null);
  const [canCreate, setCanCreate] = useState(false);
  const [snapshot, setSnapshot] = useState<ParcelSnapshot | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [permissions, setPermissions] = useState<string[]>([]);

  const applyPermissions = useCallback((context: WorkspaceContext) => {
    const allowed = context.permissions.some((c) => c === "parcels.view" || c === "personal.parcels.view");
    setCanView(allowed);
    setCanCreate(context.permissions.some((c) => c === "parcels.create" || c === "personal.parcels.register"));
    setPermissions(context.permissions);
    return allowed;
  }, []);

  /**
   * Mise à jour de l'espace. `quiet` : mise à jour de fond (toutes les 2 minutes), sans
   * indicateur ni message d'erreur ; seuls les changements sont téléchargés.
   */
  const sync = useCallback(async (quiet = false) => {
    if (!workspace) return;
    if (!quiet) {
      setSyncing(true);
      setError(null);
    }
    try {
      // Espace producteur (lot 7) : pas d'organisation, seulement son propre espace.
      const personal = workspace === "personal";
      const [{ data: organization }, { data: context }] = await Promise.all([
        personal
          ? Promise.resolve({ data: { name: "Mon espace producteur", short_name: "" } as Organization })
          : cachedGet<Organization>(api, "/api/v1/organization/", { workspace }),
        cachedGet<WorkspaceContext>(api, "/api/v1/workspace/", { workspace }),
      ]);
      setOrg(organization);
      const allowed = applyPermissions(context);
      let serverTime: string | undefined;
      if (allowed) {
        const next = await syncParcels(api, workspace, new Date(), organization.short_name || organization.name);
        serverTime = next.cursor;
        setSnapshot(next);
      }
      // Producteurs gardés pour choisir l'exploitant hors ligne (sans bloquer l'accueil).
      if (context.permissions.includes("producers.view")) void syncProducers(api, workspace, serverTime).catch(() => undefined);
      if (quiet) {
        setNow(new Date());
        return;
      }
      // Listes des formulaires terrain (cultures, campagnes, sol et eau) gardées pour le hors-ligne.
      void loadCropReferentials(api, workspace).catch(() => undefined);
      void cachedGet(api, "/api/v1/parcels/site-referentials/", { workspace }).catch(() => undefined);
      if (context.permissions.includes("visits.create"))
        void cachedGet(api, "/api/v1/visits/referentials/", { workspace }).catch(() => undefined);
      setNow(new Date());
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      if (quiet) return;
      setError(
        e instanceof NetworkError
          ? "Pas de réseau : les parcelles affichées sont celles de la dernière mise à jour."
          : e instanceof ApiError
            ? e.message
            : "Une erreur est survenue.",
      );
    } finally {
      if (!quiet) setSyncing(false);
    }
  }, [workspace, expire, applyPermissions]);

  // Ce qu'un collègue a saisi arrive tout seul : mise à jour de fond toutes les 2 minutes,
  // seulement les changements (quelques Ko), tant que l'app est ouverte et en ligne.
  useEffect(() => {
    if (!workspace || !online) return;
    const timer = setInterval(() => void sync(true), PULL_EVERY_MS);
    return () => clearInterval(timer);
  }, [workspace, online, sync]);

  // Copie locale d'abord (hors ligne), puis mise à jour si elle date de plus de 10 minutes.
  useEffect(() => {
    if (!workspace) return;
    let cancelled = false;
    // Droits et nom de l'espace gardés : l'enrôlement reste possible hors ligne.
    void cachedOnly<WorkspaceContext>("/api/v1/workspace/", { workspace }).then((c) => {
      if (!cancelled && c) applyPermissions(c);
    });
    void cachedOnly<Organization>("/api/v1/organization/", { workspace }).then((o) => {
      if (!cancelled && o) setOrg(o);
    });
    void loadSnapshot(workspace).then((cached) => {
      if (cancelled) return;
      if (cached) {
        setSnapshot(cached);
        setCanView(true);
      }
      if (!cached || isStale(cached.synced_at)) void sync();
    });
    return () => {
      cancelled = true;
    };
  }, [workspace, sync, applyPermissions]);

  // Saisies terrain envoyées : la liste des parcelles est remise à jour.
  const { ops } = useOutbox();
  const appliedCount = ops.filter((o) => o.workspace === workspace && o.status === "applied").length;
  const seenApplied = useRef<number | null>(null);
  useEffect(() => {
    if (seenApplied.current !== null && appliedCount > seenApplied.current && online) void sync();
    seenApplied.current = appliedCount;
  }, [appliedCount, online, sync]);

  // Fraîcheur affichée : rafraîchie chaque minute.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  return { org, canView, canCreate, snapshot, syncing, error, sync, now, permissions };
}
