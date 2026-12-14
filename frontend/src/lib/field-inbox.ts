/**
 * Suivi terrain unifié (lot 23D, maquette « Coopérative · Suivi terrain ») : tout ce qui remonte
 * du terrain et attend l'équipe, dans une seule file, le plus ancien d'abord. Demandes d'aide,
 * récoltes et travaux déclarés à confirmer, diagnostics en attente de l'agronome, conflits de
 * saisie. Chaque élément renvoie vers l'écran où le traiter.
 */

export type InboxKind = "help" | "declaration" | "diagnostic" | "conflict";

export type InboxItem = {
  kind: InboxKind;
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  href: string;
  action: string;
};

export const INBOX_KINDS: Record<InboxKind, { label: string; filter: string }> = {
  help: { label: "Demandes d'aide", filter: "aide" },
  declaration: { label: "Récoltes à confirmer", filter: "recoltes" },
  diagnostic: { label: "Diagnostics", filter: "diagnostics" },
  conflict: { label: "Conflits de saisie", filter: "conflits" },
};

export const OPEN_DIAGNOSTIC_STATUSES = new Set(["queued", "analysing", "to_review"]);

type Help = {
  id: string;
  producer: { name: string };
  parcel: { local_name?: string | null; agroid?: string | null } | null;
  topic_label: string;
  has_audio: boolean;
  created_at: string;
};
type Declaration = {
  id: string;
  kind: string;
  producer: { name: string };
  crop: string;
  field: string;
  quantity_kg: string | null;
  step_title: string;
  created_at: string;
};
type Diagnostic = {
  id: string;
  status: string;
  parcel: { local_name: string; agroid: string | null } | null;
  crop: string | null;
  waiting_label: string;
  created_at: string;
};
type Conflict = { id: string; entity_label: string; summary: string; author_name: string; created_at: string };

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ");

export function buildInbox(src: {
  help?: Help[] | null;
  declarations?: Declaration[] | null;
  diagnostics?: Diagnostic[] | null;
  conflicts?: Conflict[] | null;
}): InboxItem[] {
  const items: InboxItem[] = [
    ...(src.help ?? []).map((h) => ({
      kind: "help" as const,
      id: h.id,
      title: `Demande d'aide${h.has_audio ? ", message vocal" : ""} : ${h.topic_label.toLowerCase()}`,
      detail: join(h.producer.name, h.parcel?.local_name || h.parcel?.agroid),
      createdAt: h.created_at,
      href: "/demandes-aide",
      action: h.has_audio ? "Écouter" : "Répondre",
    })),
    ...(src.declarations ?? []).map((d) => ({
      kind: "declaration" as const,
      id: d.id,
      title:
        d.kind === "harvest"
          ? `Récolte déclarée : ${Math.round(Number(d.quantity_kg ?? 0)).toLocaleString("fr-FR")} kg, à confirmer`
          : `Travail déclaré : ${d.step_title}, à confirmer`,
      detail: join(d.producer.name, d.field, d.crop),
      createdAt: d.created_at,
      href: "/demandes-aide?etat=a-confirmer",
      action: "Confirmer",
    })),
    ...(src.diagnostics ?? [])
      .filter((d) => OPEN_DIAGNOSTIC_STATUSES.has(d.status))
      .map((d) => ({
        kind: "diagnostic" as const,
        id: d.id,
        title: "Diagnostic en attente de l'agronome",
        detail: join(d.parcel?.local_name || d.parcel?.agroid, d.crop, d.waiting_label),
        createdAt: d.created_at,
        href: `/diagnostics/${d.id}`,
        action: "Voir",
      })),
    ...(src.conflicts ?? []).map((c) => ({
      kind: "conflict" as const,
      id: c.id,
      title: `Conflit de saisie : ${c.entity_label}`,
      detail: join(c.author_name, c.summary),
      createdAt: c.created_at,
      href: "/conflits",
      action: "Résoudre",
    })),
  ];
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Âge d'un élément, en clair : « Aujourd'hui », « Depuis hier », « Depuis 3 jours ». */
export function ageLabel(iso: string, now = new Date()): { label: string; late: boolean } {
  const hours = (now.getTime() - new Date(iso).getTime()) / 3_600_000;
  if (hours < 1) return { label: "À l'instant", late: false };
  if (hours < 24) return { label: `Il y a ${Math.floor(hours)} h`, late: false };
  const days = Math.floor(hours / 24);
  return { label: days === 1 ? "Depuis hier" : `Depuis ${days} jours`, late: hours >= 48 };
}
