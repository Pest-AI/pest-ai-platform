/**
 * Photos et documents pris sur le terrain (J21).
 *
 * - Photo : prise avec l'appareil photo du téléphone (ou choisie dans la galerie), réduite à
 *   1 600 px et recompressée en JPEG sur le téléphone : 200 à 600 Ko au lieu de 3 à 8 Mo, ce qui
 *   compte pour le forfait de l'agent et pour l'envoi hors ligne.
 * - Document (acte, contrat, rapport) : photo du papier, ou PDF de 4 Mo au plus.
 * Le contenu est gardé en base64 : il voyage dans la file d'envoi comme les autres saisies.
 */
import { Platform } from "react-native";

export type LocalFile = {
  /** Identifiant local (clé d'affichage). */
  key: string;
  base64: string;
  contentType: "image/jpeg" | "application/pdf";
  width?: number;
  height?: number;
  name: string;
  capturedAt: string;
  sizeBytes: number;
};

const MAX_SIDE = 1600;
const TARGET_BYTES = 650_000;
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export const isPhotoSupported = () => Platform.OS === "web" && typeof document !== "undefined";

function pick(accept: string, capture: boolean): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    if (capture) input.setAttribute("capture", "environment");
    input.style.display = "none";
    input.onchange = () => {
      resolve(input.files?.[0] ?? null);
      input.remove();
    };
    // Fenêtre fermée sans choix : rien.
    window.addEventListener("focus", () => setTimeout(() => resolve(null), 1500), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

function readAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function compress(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  let quality = 0.82;
  let blob: Blob | null = null;
  for (let i = 0; i < 4; i++) {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size <= TARGET_BYTES) break;
    quality -= 0.12;
  }
  if (!blob) throw new Error("Photo illisible.");
  return { blob, width, height };
}

const key = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Prendre une photo (appareil photo, sinon galerie). null si l'agent annule. */
export async function takePhoto(): Promise<LocalFile | null> {
  return photo(true);
}

/** Choisir une photo déjà prise, dans la galerie du téléphone (ou un fichier sur ordinateur). */
export async function choosePhoto(): Promise<LocalFile | null> {
  return photo(false);
}

async function photo(camera: boolean): Promise<LocalFile | null> {
  if (!isPhotoSupported()) throw new Error("Les photos se prennent pour l'instant dans l'app navigateur.");
  const file = await pick("image/*", camera);
  if (!file) return null;
  const { blob, width, height } = await compress(file);
  return {
    key: key(),
    base64: await readAsBase64(blob),
    contentType: "image/jpeg",
    width,
    height,
    name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
    capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
    sizeBytes: blob.size,
  };
}

/** Document : photo du papier (compressée) ou PDF. */
export async function pickDocument(): Promise<LocalFile | null> {
  if (!isPhotoSupported()) throw new Error("Les documents s'ajoutent pour l'instant dans l'app navigateur.");
  const file = await pick("image/*,application/pdf", false);
  if (!file) return null;
  if (file.type === "application/pdf") {
    if (file.size > MAX_FILE_BYTES) throw new Error("PDF trop lourd : 4 Mo au plus. Photographiez plutôt le document.");
    return {
      key: key(),
      base64: await readAsBase64(file),
      contentType: "application/pdf",
      name: file.name,
      capturedAt: new Date().toISOString(),
      sizeBytes: file.size,
    };
  }
  const { blob, width, height } = await compress(file);
  return {
    key: key(),
    base64: await readAsBase64(blob),
    contentType: "image/jpeg",
    width,
    height,
    name: file.name.replace(/\.[^.]+$/, "") + ".jpg",
    capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
    sizeBytes: blob.size,
  };
}

/** Aperçu local (avant envoi). */
export const previewUri = (f: LocalFile) => `data:${f.contentType};base64,${f.base64}`;

/** Corps de `POST /files/` pour une cible donnée. */
export function attachmentBody(
  f: LocalFile,
  purpose: string,
  target: Record<string, string>,
  extra: Record<string, unknown> = {},
) {
  return {
    content_base64: f.base64,
    purpose,
    original_filename: f.name,
    captured_at: f.capturedAt,
    width_px: f.width ?? null,
    height_px: f.height ?? null,
    ...target,
    ...extra,
  };
}

export function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.round(bytes / 1024)} Ko`;
}
