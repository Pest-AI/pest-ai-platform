/**
 * Messages du producteur (lot 20D) : ses demandes d'aide et ses diagnostics, en une seule liste,
 * la plus récente en haut, avec un point sur ce qu'il n'a pas encore lu. « Lu » est gardé sur le
 * téléphone (aucun appel au serveur, marche sans réseau).
 */
import { store } from "./storage";

export type HelpLite = {
  id: string;
  topic: string;
  topic_label?: string;
  message: string;
  status: string;
  reply: string;
  has_audio: boolean;
  has_reply_audio: boolean;
  handled_by: string;
  handled_at: string | null;
  created_at: string;
};

export type DiagLite = {
  id: string;
  status: string;
  crop?: string | null;
  issue?: { name_fr: string } | null;
  provisional?: { issue: string } | null;
  parcel: { agroid?: string | null; local_name?: string | null };
  created_at: string;
  updated_at?: string;
  reviewed_at?: string | null;
};

export type Thread = {
  /** Clé stable : « help:<id> » ou « diag:<id> ». */
  key: string;
  kind: "help" | "diagnostic";
  id: string;
  topic: string;
  title: string;
  preview: string;
  /** Moment de la dernière nouvelle (réponse, ou envoi). */
  at: string;
  answered: boolean;
  /** Une réponse arrivée depuis la dernière ouverture. */
  unread: boolean;
  href: string;
};

export type Seen = Record<string, string>;

const SEEN_KEY = "pestai:producer-messages-seen";

/** Navigateur : stockage local (rien de sensible, doit survivre au rechargement) ; sinon le
 * stockage de l'app. */
function local(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

async function read(): Promise<string | null> {
  const ls = local();
  return ls ? ls.getItem(SEEN_KEY) : store.get(SEEN_KEY);
}

async function write(value: string): Promise<void> {
  const ls = local();
  if (ls) ls.setItem(SEEN_KEY, value);
  else await store.set(SEEN_KEY, value);
}

export async function loadSeen(): Promise<Seen> {
  try {
    const raw = await read();
    return raw ? (JSON.parse(raw) as Seen) : {};
  } catch {
    return {};
  }
}

/** Ouverture d'une conversation : sa dernière nouvelle est lue. */
export async function markThreadSeen(key: string, at: string): Promise<void> {
  const seen = await loadSeen();
  seen[key] = at;
  await write(JSON.stringify(seen)).catch(() => undefined);
}

function helpThread(h: HelpLite, topicName: (code: string) => string, seen: Seen): Thread {
  const answered = h.status === "handled";
  const at = answered && h.handled_at ? h.handled_at : h.created_at;
  const key = `help:${h.id}`;
  const who = h.handled_by || "Votre agent";
  let preview: string;
  if (answered && h.reply) preview = `${who} : ${h.reply}`;
  else if (answered && h.has_reply_audio) preview = `${who} vous a laissé un message vocal`;
  else if (answered) preview = `${who} a traité votre demande`;
  else if (h.message) preview = `Vous : ${h.message}`;
  else if (h.has_audio) preview = "Vous : message vocal";
  else preview = "En attente de réponse";
  return {
    key,
    kind: "help",
    id: h.id,
    topic: h.topic,
    title: topicName(h.topic),
    preview,
    at,
    answered,
    unread: answered && seen[key] !== at,
    href: `/message/${h.id}`,
  };
}

function diagThread(d: DiagLite, seen: Seen): Thread {
  const answered = d.status === "validated" || d.status === "rejected";
  const at = (answered && d.reviewed_at) || d.created_at;
  const key = `diag:${d.id}`;
  const place = d.parcel.local_name || d.parcel.agroid || "";
  let preview: string;
  if (d.status === "validated") preview = `Réponse de l'agronome : ${d.issue?.name_fr ?? "voir la réponse"}`;
  else if (d.status === "rejected") preview = "Photo à reprendre : voir le conseil";
  else if (d.provisional) preview = `Premiers gestes : ${d.provisional.issue}`;
  else preview = "L'agronome regarde votre photo";
  return {
    key,
    kind: "diagnostic",
    id: d.id,
    topic: "plant",
    title: ["Photo de la plante", d.crop, place].filter(Boolean).join(" · "),
    preview,
    at,
    answered,
    unread: answered && seen[key] !== at,
    href: `/diagnostic/${d.id}`,
  };
}

export function buildThreads(help: HelpLite[], diags: DiagLite[], topicName: (code: string) => string, seen: Seen): Thread[] {
  return [...help.map((h) => helpThread(h, topicName, seen)), ...diags.map((d) => diagThread(d, seen))].sort((a, b) => b.at.localeCompare(a.at));
}

export function unreadCount(threads: Thread[]): number {
  return threads.filter((t) => t.unread).length;
}
