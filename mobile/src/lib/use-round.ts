/**
 * Tournée du jour vue depuis n'importe quel écran (producteurs, carte, fiche de parcelle) : les
 * priorités (copie hors ligne d'abord), la tournée choisie sur le téléphone et les visites faites
 * aujourd'hui. Relu à chaque retour sur l'écran.
 */
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import { api } from "./client";
import { cachedGet } from "./offline-cache";
import { useOutbox } from "./outbox";
import { type Priority, buildRound, tourKey, visitsToday } from "./round";
import { store } from "./storage";

export function useTodayRound(workspace: string | null) {
  const { ops } = useOutbox();
  const [rows, setRows] = useState<Priority[] | null>(null);
  const [picked, setPicked] = useState<string[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (!workspace || workspace === "personal") return;
      void cachedGet<Priority[]>(api, "/api/v1/priorities/", { workspace })
        .then((r) => setRows(r.data))
        .catch(() => setRows([]));
      void store.get(tourKey(workspace)).then((saved) => setPicked(saved ? (JSON.parse(saved) as string[]) : null));
    }, [workspace]),
  );
  const visited = useMemo(() => visitsToday(ops, workspace ?? ""), [ops, workspace]);
  const round = useMemo(() => buildRound(rows ?? [], picked, visited, null), [rows, picked, visited]);
  return { rows, round, visited };
}
