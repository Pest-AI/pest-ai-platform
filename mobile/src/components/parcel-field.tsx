import { useRouter } from "expo-router";
import { Camera, ClipboardList, CloudUpload, FileText, FlaskConical, Images, Leaf, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";

import { RemoteImage } from "@/components/photos";
import { T } from "@/components/ui";
import { NetworkError, SessionExpiredError } from "@/lib/api";
import { api } from "@/lib/client";
import { cachedGet } from "@/lib/offline-cache";
import { submit as submitOp, useOutbox } from "@/lib/outbox";
import { type LocalFile, attachmentBody, pickDocument, takePhoto } from "@/lib/photos";
import type { components } from "@/lib/schema";
import { useSession } from "@/lib/session";
import type { Paginated } from "@/lib/types";
import { colors, radius } from "@/theme";
import { ModalFrame } from "@/components/app-frame";
import { useLayout } from "@/lib/layout";

type Visit = components["schemas"]["FieldVisit"];
type Attachment = components["schemas"]["Attachment"];

export const PURPOSE_LABELS: Record<string, string> = {
  photo_symptom: "Symptôme",
  photo_overview: "Vue d'ensemble",
  photo_harvest: "Récolte",
  photo_producer: "Producteur",
  tenure_document: "Document foncier",
  report: "Rapport d'analyse",
  other: "Autre",
};
const CONDITION: Record<string, string> = { good: "Bon état", average: "État moyen", poor: "Mauvais état" };

const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/** Visites de la parcelle : dernières visites, celles en attente d'envoi, « Nouvelle visite ». */
export function ParcelVisits({ parcelId, canCreate, reload }: { parcelId: string; canCreate: boolean; reload: number }) {
  const { workspace, expire } = useSession();
  const router = useRouter();
  const { ops } = useOutbox();
  const [visits, setVisits] = useState<Visit[] | null>(null);
  const [count, setCount] = useState(0);
  const [viewer, setViewer] = useState<Attachment | null>(null);

  useEffect(() => {
    if (!workspace) return;
    let alive = true;
    cachedGet<Paginated<Visit>>(api, "/api/v1/visits/", { workspace, query: { parcel: parcelId } })
      .then(({ data }) => {
        if (!alive) return;
        setVisits(data.results);
        setCount(data.count);
      })
      .catch((e) => {
        if (e instanceof SessionExpiredError) expire();
        else if (alive) setVisits([]);
      });
    return () => {
      alive = false;
    };
  }, [workspace, parcelId, reload, expire]);

  const waiting = ops.filter((o) => o.entity_type === "visit" && o.status === "pending" && o.payload.parcel === parcelId).length;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <ClipboardList size={18} color={colors.forest} />
        <T style={[styles.h2, { flex: 1 }]}>Visites</T>
        {count > 3 ? <T style={styles.meta}>{count} visites</T> : null}
      </View>
      {waiting ? (
        <View style={styles.waiting}>
          <CloudUpload size={16} color={colors.warning} />
          <T style={{ color: colors.warning, fontSize: 13, flex: 1 }}>
            {waiting} visite{waiting > 1 ? "s" : ""} sur le téléphone, envoyée{waiting > 1 ? "s" : ""} au retour du réseau.
          </T>
        </View>
      ) : null}
      {visits === null ? (
        <T style={[styles.meta, { marginTop: 6 }]}>Chargement…</T>
      ) : visits.length ? (
        visits.slice(0, 3).map((v) => {
          const photos = [...v.attachments, ...v.observations.flatMap((o) => o.attachments)];
          const problems = v.observations.filter((o) => o.observation_type !== "general").length;
          return (
            <View key={v.id} style={styles.visit}>
              <T style={{ fontWeight: "700" }}>
                {date(v.started_at)} · {v.field_agent_name || "Agent"}
              </T>
              <T style={styles.meta}>
                {[
                  v.general_condition ? CONDITION[v.general_condition] ?? v.general_condition : "",
                  v.observations.length ? `${v.observations.length} observation${v.observations.length > 1 ? "s" : ""}` : "Rien à signaler",
                  problems && v.observations.some((o) => o.severity === "high") ? "gravité forte" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </T>
              {photos.length ? (
                <View style={styles.thumbs}>
                  {photos.slice(0, 4).map((a) => (
                    <Pressable key={a.id} onPress={() => setViewer(a)} accessibilityRole="imagebutton" accessibilityLabel={`Voir : ${PURPOSE_LABELS[a.purpose] ?? "photo"}`}>
                      <RemoteImage url={a.url} size={64} label={PURPOSE_LABELS[a.purpose] ?? "Photo"} contentType={a.content_type} />
                    </Pressable>
                  ))}
                  {photos.length > 4 ? <T style={[styles.meta, { alignSelf: "center" }]}>+{photos.length - 4}</T> : null}
                </View>
              ) : null}
            </View>
          );
        })
      ) : (
        <T style={[styles.meta, { marginTop: 6 }]}>Aucune visite enregistrée.</T>
      )}
      {canCreate ? (
        <Pressable
          onPress={() => router.push({ pathname: "/visites/nouvelle", params: { parcelle: parcelId } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
        >
          <ClipboardList size={18} color="#fff" />
          <T style={{ color: "#fff", fontWeight: "700" }}>Nouvelle visite</T>
        </Pressable>
      ) : null}
      {canCreate ? (
        <Pressable
          onPress={() => router.push({ pathname: "/diagnostic/nouveau", params: { parcelle: parcelId } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.ctaSecondary, pressed && { opacity: 0.85 }]}
        >
          <Leaf size={18} color={colors.forest} />
          <T style={{ color: colors.forest, fontWeight: "700" }}>Plante malade : demander un diagnostic</T>
        </Pressable>
      ) : null}
      <Viewer item={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

/** Photos et documents de la parcelle (avec ceux des visites) ; ajout direct. */
export function ParcelMedia({ parcelId, label, canAdd, reload }: { parcelId: string; label: string; canAdd: boolean; reload: number }) {
  const { workspace, expire } = useSession();
  const { ops } = useOutbox();
  const [items, setItems] = useState<Attachment[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [viewer, setViewer] = useState<Attachment | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!workspace) return;
    let alive = true;
    cachedGet<Attachment[]>(api, "/api/v1/files/", { workspace, query: { parcel: parcelId } })
      .then(({ data }) => alive && setItems(data))
      .catch((e) => {
        if (e instanceof SessionExpiredError) expire();
        else if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
  }, [workspace, parcelId, reload, tick, expire]);

  const waiting = ops.filter((o) => o.entity_type === "attachment" && o.status === "pending" && o.payload.parcel === parcelId).length;

  async function add(kind: "photo" | "document" | "report") {
    if (!workspace) return;
    setMessage(null);
    setBusy(kind);
    try {
      const file: LocalFile | null = kind === "photo" ? await takePhoto() : await pickDocument();
      if (!file) return;
      const purpose = kind === "photo" ? "photo_overview" : kind === "report" ? "report" : "tenure_document";
      const r = await submitOp(api, {
        workspace,
        entity_type: "attachment",
        params: {},
        payload: attachmentBody(file, purpose, { parcel: parcelId }),
        label: `${PURPOSE_LABELS[purpose]} · ${label}`,
      });
      if (r.kind === "applied") {
        setMessage({ tone: "ok", text: kind === "photo" ? "Photo ajoutée." : "Document ajouté." });
        setTick((t) => t + 1);
      } else setMessage({ tone: "ok", text: "Gardé sur le téléphone : envoi au retour du réseau." });
    } catch (e) {
      if (e instanceof SessionExpiredError) return expire();
      setMessage({ tone: "error", text: e instanceof NetworkError ? "Pas de réseau. Réessayez." : e instanceof Error ? e.message : "Ajout impossible." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Images size={18} color={colors.forest} />
        <T style={[styles.h2, { flex: 1 }]}>Photos et documents</T>
        {items?.length ? <T style={styles.meta}>{items.length}</T> : null}
      </View>
      {waiting ? (
        <View style={styles.waiting}>
          <CloudUpload size={16} color={colors.warning} />
          <T style={{ color: colors.warning, fontSize: 13, flex: 1 }}>
            {waiting} fichier{waiting > 1 ? "s" : ""} en attente d&apos;envoi.
          </T>
        </View>
      ) : null}
      {items === null ? (
        <T style={[styles.meta, { marginTop: 6 }]}>Chargement…</T>
      ) : items.length ? (
        <View style={styles.gallery}>
          {items.slice(0, 12).map((a) => (
            <Pressable key={a.id} onPress={() => setViewer(a)} accessibilityRole="imagebutton" accessibilityLabel={`Voir : ${PURPOSE_LABELS[a.purpose] ?? "fichier"}`} style={{ gap: 4, width: 88 }}>
              <RemoteImage url={a.url} size={88} label={PURPOSE_LABELS[a.purpose] ?? "Photo"} contentType={a.content_type} />
              <T style={{ fontSize: 11, color: colors.muted }} numberOfLines={1}>
                {PURPOSE_LABELS[a.purpose] ?? a.purpose}
              </T>
            </Pressable>
          ))}
        </View>
      ) : (
        <T style={[styles.meta, { marginTop: 6 }]}>Aucune photo pour l&apos;instant.</T>
      )}
      {message ? <T style={{ marginTop: 8, fontSize: 13, color: message.tone === "ok" ? colors.success : colors.danger }}>{message.text}</T> : null}
      {canAdd ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 }}>
          <Pressable onPress={() => void add("photo")} disabled={!!busy} accessibilityRole="button" style={[styles.secondary, styles.grow]}>
            <Camera size={16} color={colors.forest} />
            <T style={styles.secondaryText}>{busy === "photo" ? "Photo…" : "Photo de la parcelle"}</T>
          </Pressable>
          <Pressable onPress={() => void add("document")} disabled={!!busy} accessibilityRole="button" style={[styles.secondary, styles.grow]}>
            <FileText size={16} color={colors.forest} />
            <T style={styles.secondaryText}>{busy === "document" ? "Document…" : "Document foncier"}</T>
          </Pressable>
          <Pressable onPress={() => void add("report")} disabled={!!busy} accessibilityRole="button" style={[styles.secondary, styles.grow]}>
            <FlaskConical size={16} color={colors.forest} />
            <T style={styles.secondaryText}>{busy === "report" ? "Rapport…" : "Rapport d'analyse"}</T>
          </Pressable>
        </View>
      ) : null}
      <Viewer item={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

/** Agrandissement d'une photo (les PDF s'ouvrent dans le navigateur, avec la session). */
function Viewer({ item, onClose }: { item: Attachment | null; onClose: () => void }) {
  const { height } = useWindowDimensions();
  const { width } = useLayout(); // largeur du cadre de l'app
  const { workspace } = useSession();
  const [opening, setOpening] = useState(false);
  const isPdf = item?.content_type === "application/pdf";
  const openPdf = async () => {
    if (!item || !workspace) return;
    setOpening(true);
    try {
      const blob = await api.request<Blob>(item.url, { workspace, as: "blob" });
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    } catch {
      // hors ligne : le document reste indisponible
    } finally {
      setOpening(false);
    }
  };
  const size = Math.min(width - 32, height - 200, 900);
  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose}>
      <ModalFrame>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer">
        {item ? (
          <View style={{ gap: 10, alignItems: "center" }}>
            <RemoteImage url={item.url} size={size} label={PURPOSE_LABELS[item.purpose] ?? "Photo"} contentType={item.content_type} fit="contain" />
            <T style={{ color: "#fff", fontWeight: "700" }}>{PURPOSE_LABELS[item.purpose] ?? item.purpose}</T>
            {isPdf ? (
              <Pressable onPress={() => void openPdf()} accessibilityRole="button" style={[styles.cta, { paddingHorizontal: 20, marginTop: 4 }]}>
                <FileText size={18} color="#fff" />
                <T style={{ color: "#fff", fontWeight: "700" }}>{opening ? "Ouverture…" : "Ouvrir le document"}</T>
              </Pressable>
            ) : null}
            <T style={{ color: "rgba(255,255,255,0.75)", fontSize: 13 }}>
              {date(item.captured_at ?? item.created_at)}
              {item.uploaded_by_name ? ` · ${item.uploaded_by_name}` : ""}
            </T>
          </View>
        ) : null}
        <View style={styles.close}>
          <X size={22} color="#fff" />
        </View>
      </Pressable>
      </ModalFrame>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.canvas, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  h2: { fontSize: 17, fontWeight: "700" },
  meta: { color: colors.muted, fontSize: 13 },
  visit: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, gap: 4 },
  thumbs: { flexDirection: "row", gap: 8, marginTop: 6 },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  waiting: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.warningBg },
  cta: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.forest,
    borderRadius: radius.md,
    paddingVertical: 12,
    marginTop: 14,
  },
  ctaSecondary: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.forest,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  secondary: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brand100,
    paddingVertical: 11,
    paddingHorizontal: 8,
  },
  grow: { flexGrow: 1, flexBasis: 150 },
  secondaryText: { color: colors.forest, fontWeight: "700", fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: "rgba(8,18,13,0.92)", alignItems: "center", justifyContent: "center", padding: 16 },
  close: { position: "absolute", top: 24, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
});
