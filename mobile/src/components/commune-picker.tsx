import { ChevronRight, MapPin } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Alert, Button, Input, T } from "@/components/ui";
import { ApiError, NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { type Commune, filterCommunes } from "@/lib/communes";
import { cachedGet, cachedOnly } from "@/lib/offline-cache";
import { submit as submitOp } from "@/lib/outbox";
import { colors, radius } from "@/theme";

type Current = { code: string; name: string; department: string } | null;

/**
 * Commune de la parcelle (lot 4) : liste officielle gardée sur le téléphone, choix envoyé
 * par la file d'envoi (fonctionne sans réseau).
 */
export function CommunePicker({
  workspace,
  parcelId,
  agroid,
  current,
  editable,
  onExpire,
  onSaved,
}: {
  workspace: string;
  parcelId: string;
  agroid: string;
  current: Current;
  editable: boolean;
  onExpire: () => void;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState<Commune[] | null>(null);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<Current>(current);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setChosen(current), [current]);

  useEffect(() => {
    if (!open || all) return;
    void (async () => {
      try {
        const r = await cachedGet<Commune[]>(api, "/api/v1/communes/", {
          workspace,
        });
        setAll(r.data);
      } catch (e) {
        if (e instanceof SessionExpiredError) return onExpire();
        if (e instanceof NetworkError)
          setAll(
            (await cachedOnly<Commune[]>("/api/v1/communes/", { workspace })) ??
              [],
          );
      }
    })();
  }, [open, all, workspace, onExpire]);

  const shown = useMemo(
    () => filterCommunes(all ?? [], query).slice(0, 40),
    [all, query],
  );

  async function choose(c: Commune) {
    setBusy(true);
    setError(null);
    try {
      const sent = await submitOp(api, {
        workspace,
        entity_type: "parcel_commune",
        params: { parcel: parcelId },
        payload: { commune: c.code },
        label: `Commune ${c.name} · ${agroid}`,
      });
      setChosen({ code: c.code, name: c.name, department: c.department });
      setQueued(sent.kind === "queued");
      setOpen(false);
      setQuery("");
      if (sent.kind === "applied") onSaved();
    } catch (e) {
      if (e instanceof SessionExpiredError) return onExpire();
      setError(
        e instanceof ApiError ? e.message : "Enregistrement impossible.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <MapPin size={18} color={colors.forest} />
        <T style={{ fontSize: 16, fontWeight: "700", flex: 1 }}>Commune</T>
      </View>
      <T style={{ marginTop: 6, color: chosen ? colors.ink : colors.muted }}>
        {chosen
          ? `${chosen.name} · département de ${chosen.department}`
          : "Non renseignée"}
      </T>
      {queued ? (
        <T style={{ marginTop: 4, fontSize: 13, color: colors.warning }}>
          Gardée sur le téléphone : envoi au retour du réseau.
        </T>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}
      {editable && !open ? (
        <View style={{ marginTop: 10 }}>
          <Button
            label={chosen ? "Changer la commune" : "Choisir la commune"}
            variant="secondary"
            onPress={() => setOpen(true)}
          />
        </View>
      ) : null}
      {open ? (
        <View style={{ marginTop: 10, gap: 8 }}>
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Nom de la commune ou du département"
            accessibilityLabel="Rechercher une commune"
            autoFocus
          />
          {all === null ? (
            <T style={{ color: colors.muted }}>Chargement…</T>
          ) : null}
          {all && all.length === 0 ? (
            <T style={{ color: colors.muted }}>
              Liste des communes pas encore sur le téléphone : ouvrez cette
              fiche une fois avec du réseau.
            </T>
          ) : null}
          {shown.map((c) => (
            <Pressable
              key={c.code}
              disabled={busy}
              onPress={() => void choose(c)}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, département de ${c.department}`}
              style={styles.row}
            >
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: "700" }}>{c.name}</T>
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  Département de {c.department}
                </T>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ))}
          <Button
            label="Annuler"
            variant="ghost"
            onPress={() => setOpen(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
});
