import { Camera, FileText, Images, X } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";

import { T } from "@/components/ui";
import { api } from "@/lib/client";
import { type LocalFile, choosePhoto, formatSize, pickDocument, previewUri, takePhoto } from "@/lib/photos";
import { useSession } from "@/lib/session";
import { colors, radius } from "@/theme";

/** Photos prises (pas encore envoyées) : vignettes, retrait, ajout. */
export function PhotoStrip({
  files,
  onChange,
  label = "Prendre une photo",
  document = false,
  max = 6,
}: {
  files: LocalFile[];
  onChange: (files: LocalFile[]) => void;
  label?: string;
  document?: boolean;
  max?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async (fromGallery = false) => {
    setError(null);
    setBusy(true);
    try {
      const f = document ? await pickDocument() : fromGallery ? await choosePhoto() : await takePhoto();
      if (f) onChange([...files, f]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Photo impossible.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.strip}>
        {files.map((f) => (
          <View key={f.key} style={styles.thumb}>
            {f.contentType === "application/pdf" ? (
              <View style={[styles.img, styles.pdf]}>
                <FileText size={26} color={colors.forest} />
                <T style={{ fontSize: 11, color: colors.muted }}>PDF</T>
              </View>
            ) : (
              <Image source={{ uri: previewUri(f) }} style={styles.img} accessibilityLabel="Photo prise" />
            )}
            <T style={styles.size}>{formatSize(f.sizeBytes)}</T>
            <Pressable
              onPress={() => onChange(files.filter((x) => x.key !== f.key))}
              accessibilityRole="button"
              accessibilityLabel="Retirer cette photo"
              hitSlop={8}
              style={styles.remove}
            >
              <X size={14} color="#fff" />
            </Pressable>
          </View>
        ))}
        {files.length < max ? (
          <Pressable onPress={() => void add()} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}>
            {busy ? <ActivityIndicator color={colors.forest} /> : document ? <FileText size={24} color={colors.forest} /> : <Camera size={24} color={colors.forest} />}
            <T style={{ fontSize: 12, fontWeight: "700", color: colors.forest, textAlign: "center" }}>{label}</T>
          </Pressable>
        ) : null}
        {files.length < max && !document ? (
          <Pressable
            onPress={() => void add(true)}
            accessibilityRole="button"
            accessibilityLabel="Choisir dans la galerie"
            style={({ pressed }) => [styles.add, pressed && { opacity: 0.8 }]}
          >
            <Images size={24} color={colors.forest} />
            <T style={{ fontSize: 12, fontWeight: "700", color: colors.forest, textAlign: "center" }}>Galerie</T>
          </Pressable>
        ) : null}
      </View>
      {error ? <T style={{ color: colors.danger, fontSize: 13 }}>{error}</T> : null}
    </View>
  );
}

const cache = new Map<string, string>();

/** Image ou document stocké sur le serveur, lu avec les droits de l'agent (jamais public). */
export function RemoteImage({
  url,
  size = 96,
  label,
  contentType,
  fit = "cover",
  round = false,
}: {
  url: string;
  size?: number;
  label: string;
  contentType?: string;
  fit?: "cover" | "contain";
  round?: boolean;
}) {
  const { workspace } = useSession();
  const [uri, setUri] = useState<string | null>(cache.get(url) ?? null);
  const [failed, setFailed] = useState(false);
  const isPdf = contentType === "application/pdf";
  useEffect(() => {
    if (uri || isPdf || !workspace) return;
    let alive = true;
    api
      .request<Blob>(url, { workspace, as: "blob" })
      .then((blob) => {
        const local = URL.createObjectURL(blob);
        cache.set(url, local);
        if (alive) setUri(local);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [url, uri, workspace, isPdf]);
  const box = { width: size, height: size, borderRadius: round ? size / 2 : radius.sm };
  if (isPdf)
    return (
      <View style={[box, styles.pdf]} accessibilityLabel={label}>
        <FileText size={size / 3} color={colors.forest} />
        <T style={{ fontSize: 11, color: colors.muted }}>PDF</T>
      </View>
    );
  if (!uri)
    return (
      <View style={[box, styles.pdf]} accessibilityLabel={label}>
        {failed ? <T style={{ fontSize: 11, color: colors.muted, textAlign: "center" }}>Hors ligne</T> : <ActivityIndicator color={colors.forest} />}
      </View>
    );
  return <Image source={{ uri }} style={box} resizeMode={fit} accessibilityLabel={label} />;
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  thumb: { width: 96, gap: 4 },
  img: { width: 96, height: 96, borderRadius: radius.sm, backgroundColor: colors.subtle },
  pdf: { alignItems: "center", justifyContent: "center", gap: 2, backgroundColor: colors.brand50 },
  size: { fontSize: 11, color: colors.muted, textAlign: "center" },
  remove: { position: "absolute", top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(15,31,23,0.7)", alignItems: "center", justifyContent: "center" },
  add: {
    width: 96,
    height: 96,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.brand100,
    backgroundColor: colors.brand50,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 6,
  },
});
