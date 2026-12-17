/**
 * Lot 25E : enregistrer un message vocal dans le Web OS (conseil de l'agronome). Même
 * principe que l'app terrain (mobile/src/lib/voice-recorder.ts) : MediaRecorder du navigateur,
 * Opus à 24 kbit/s, 120 secondes au plus (environ 480 Ko en base64).
 */
export const MAX_SECONDS = 120;

const PREFERRED = [
  "audio/webm;codecs=opus",
  "audio/ogg;codecs=opus",
  "audio/mp4",
  "audio/webm",
];

export function canRecord(): boolean {
  return (
    typeof globalThis.MediaRecorder !== "undefined" &&
    !!globalThis.navigator?.mediaDevices?.getUserMedia
  );
}

/** Premier format pris en charge par le navigateur ("" : celui par défaut). */
export function pickMime(isSupported: (m: string) => boolean): string {
  return PREFERRED.find((m) => isSupported(m)) ?? "";
}

/** « 0:07 », « 1:30 ». */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type Recording = {
  blob: Blob;
  mime: string;
  seconds: number;
  url: string;
};
export type Recorder = { stop: () => void; cancel: () => void };

/** Démarre l'enregistrement ; `onDone` reçoit le son (arrêt manuel ou au bout de 120 s). */
export async function startRecording(
  onTick: (seconds: number) => void,
  onDone: (r: Recording) => void,
): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = pickMime((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, {
    ...(mime ? { mimeType: mime } : {}),
    audioBitsPerSecond: 24000,
  });
  const chunks: Blob[] = [];
  const started = Date.now();
  let cancelled = false;
  const timer = setInterval(() => {
    const s = (Date.now() - started) / 1000;
    onTick(s);
    if (s >= MAX_SECONDS && rec.state === "recording") rec.stop();
  }, 250);
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  rec.onstop = () => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    if (cancelled || !chunks.length) return;
    const type =
      (rec.mimeType || mime || "audio/webm").split(";")[0] ?? "audio/webm";
    const blob = new Blob(chunks, { type });
    onDone({
      blob,
      mime: type,
      seconds: Math.min(
        MAX_SECONDS,
        Math.max(1, Math.round((Date.now() - started) / 1000)),
      ),
      url: URL.createObjectURL(blob),
    });
  };
  rec.start(1000);
  return {
    stop: () => {
      if (rec.state === "recording") rec.stop();
    },
    cancel: () => {
      cancelled = true;
      if (rec.state === "recording") rec.stop();
    },
  };
}

/** Le son en base64 (sans l'en-tête data:) pour l'envoyer à l'API. */
export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
