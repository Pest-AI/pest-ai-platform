import { FileText } from "lucide-react";

import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/spaces";

type Visit = components["schemas"]["FieldVisit"];
type Attachment = components["schemas"]["Attachment"];
type Refs = components["schemas"]["VisitReferentials"] | null;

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
const SEVERITY_TONE: Record<string, string> = {
  high: "bg-danger-bg text-danger",
  medium: "bg-warning-bg text-warning",
  low: "bg-surface text-muted",
};

const label = (items: { value: string; label: string }[] | undefined, v: string) => items?.find((i) => i.value === v)?.label ?? v;

/** Vignette d'une photo (ou d'un PDF), lue par le Web OS avec la session : jamais publique. */
export function Thumb({ item, size = "size-20" }: { item: Attachment; size?: string }) {
  const title = `${PURPOSE_LABELS[item.purpose] ?? item.purpose}${item.uploaded_by_name ? ` · ${item.uploaded_by_name}` : ""}`;
  return (
    <a
      href={`/fichiers/${item.file_id}`}
      target="_blank"
      rel="noopener"
      title={title}
      className={`${size} block shrink-0 overflow-hidden rounded-xl border border-line bg-surface focus-visible:outline-2 focus-visible:outline-leaf`}
    >
      {item.kind === "document" || item.content_type === "application/pdf" ? (
        <span className="flex size-full flex-col items-center justify-center gap-1 text-[11px] text-muted">
          <FileText className="size-5 text-leaf" aria-hidden />
          PDF
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- fichier privé servi par le Web OS
        <img src={`/fichiers/${item.file_id}`} alt={title} loading="lazy" className="size-full object-cover" />
      )}
    </a>
  );
}

export function VisitList({ visits, refs }: { visits: Visit[]; refs: Refs }) {
  return (
    <ul className="space-y-3">
      {visits.map((v) => {
        const photos = [...v.attachments, ...v.observations.flatMap((o) => o.attachments)];
        return (
          <li key={v.id} className="rounded-xl border border-line px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[14px] font-semibold">
                {formatDate(v.started_at)} · {v.field_agent_name || "Agent"}
              </p>
              <p className="text-[12px] text-muted">
                {[v.crop_cycle?.label, v.general_condition ? CONDITION[v.general_condition] : ""].filter(Boolean).join(" · ")}
              </p>
            </div>
            {v.observations.length ? (
              <ul className="mt-2 space-y-1.5">
                {v.observations.map((o) => {
                  const symptoms = Array.isArray(o.symptoms) ? (o.symptoms as string[]) : [];
                  return (
                    <li key={o.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="font-medium">{label(refs?.observation_types, o.observation_type)}</span>
                      {o.severity ? (
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${SEVERITY_TONE[o.severity] ?? ""}`}>
                          {label(refs?.severities, o.severity)}
                        </span>
                      ) : null}
                      {symptoms.length ? <span className="text-muted">{symptoms.map((s) => label(refs?.symptoms, s)).join(", ")}</span> : null}
                      {o.affected_share ? <span className="text-muted">· {label(refs?.affected_share, o.affected_share)}</span> : null}
                      {o.description ? <span className="w-full text-muted">« {o.description} »</span> : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-1 text-[13px] text-muted">Rien à signaler.</p>
            )}
            {v.notes ? <p className="mt-2 text-[13px]">{v.notes}</p> : null}
            {photos.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {photos.slice(0, 8).map((a) => (
                  <Thumb key={a.id} item={a} size="size-16" />
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function MediaGrid({ items }: { items: Attachment[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-3">
      {items.slice(0, 24).map((a) => (
        <li key={a.id} className="space-y-1">
          <Thumb item={a} size="aspect-square w-full" />
          <p className="truncate text-[11px] text-muted">
            {PURPOSE_LABELS[a.purpose] ?? a.purpose} · {formatDate(a.captured_at ?? a.created_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
