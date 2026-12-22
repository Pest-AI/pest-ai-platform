import { ArrowLeft, Camera, History, MapPinned, ShieldAlert, Stethoscope } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type * as React from "react";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";
import { FIELDS, IMPORTANCE, ISSUE_TYPES, MONTHS, PRESENCE, SEASONS_RISK, SEVERITY, STATUS, URGENCY } from "@/lib/knowledge-labels";
import { cn } from "@/lib/utils";

import { Decisions, EntryDialog, type Option } from "../entry-dialogs";

type EntryProps = React.ComponentProps<typeof EntryDialog>;
import { KnowledgeShell } from "../shell";

export const metadata: Metadata = { title: "Fiche · Base de connaissances" };

type IssueCrop = components["schemas"]["IssueCrop"];
type Protocol = components["schemas"]["Protocol"];
type ZoneContext = components["schemas"]["ZoneContext"];

const UUID = /^[0-9a-f-]{36}$/;
const MAX_OPTION_PAGES = 6;
const SEVERITY_STYLE: Record<string, string> = {
  low: "bg-brand-50 text-success",
  medium: "bg-warning-bg text-[#8a5a00]",
  high: "bg-danger-bg text-danger",
};
const ENTITY_LABELS: Record<string, string> = {
  issue: "Problème",
  issue_crop: "Culture",
  zone_context: "Zone",
  protocol: "Conduite à tenir",
};
const FIELD_LABELS: Record<string, string> = Object.fromEntries(
  [...FIELDS.issue, ...FIELDS.crop, ...FIELDS.zone, ...FIELDS.protocol].map((f) => [f.name, f.label]),
);

function Status({ status }: { status: string }) {
  const st = STATUS[status as keyof typeof STATUS];
  return <StatusPill tone={st?.tone ?? "neutral"}>{st?.label ?? status}</StatusPill>;
}

function Block({ label, children, tone }: { label: string; children: React.ReactNode; tone?: "warn" }) {
  return (
    <div className={cn("rounded-xl p-3.5", tone === "warn" ? "bg-warning-bg" : "bg-surface")}>
      <p className={cn("text-[12px] font-semibold", tone === "warn" ? "text-[#8a5a00]" : "text-muted")}>{label}</p>
      <div className="mt-1 text-[14px] leading-6 whitespace-pre-line">{children}</div>
    </div>
  );
}

function ValidatedBy({ name, at }: { name?: string | null; at?: string | null }) {
  if (!name || !at) return null;
  return (
    <span className="text-[12.5px] text-muted">
      Validé par {name} le {new Date(at).toLocaleDateString("fr-FR")}
    </span>
  );
}

/** Fiche d'un problème : reconnaissance par culture, contexte par zone, conduite à tenir, historique. */
export default async function KnowledgeIssuePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ culture?: string; formulaire?: string }>;
}) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const sp = await searchParams;
  const api = await getApi();
  const access = await getKnowledgeAccess();
  const [detail, history, zonesRes, cropsRes] = await Promise.all([
    api.GET("/api/v1/knowledge/issues/{id}/", { params: { path: { id } } }),
    api.GET("/api/v1/knowledge/issues/{id}/history/", { params: { path: { id } } }),
    api.GET("/api/v1/knowledge/zones/"),
    api.GET("/api/v1/knowledge/crops/"),
  ]);
  const issue = detail.data;
  if (!issue) notFound();
  const zones = zonesRes.data ?? [];
  const allCrops = cropsRes.data ?? [];

  // Problèmes proposables comme « sosies » (formulaire de reconnaissance).
  const others: Option[] = [];
  if (access.can_manage) {
    for (let page = 1; page <= MAX_OPTION_PAGES; page++) {
      const { data } = await api.GET("/api/v1/knowledge/issues/", { params: { query: { page } } });
      if (!data) break;
      for (const o of data.results) if (o.id !== issue.id) others.push({ value: o.id, label: o.name_fr });
      if (!data.next) break;
    }
  }

  const crops = issue.crops;
  const current: IssueCrop | undefined = crops.find((c) => c.crop.code === sp.culture) ?? crops[0];
  // Lot 42 : modifier demande une tâche « fiches » sur la culture ; les principaux valident.
  const editIssue = canEdit(access, "knowledge", crops.map((c) => c.crop.code));
  const editCrop = canEdit(access, "knowledge", current ? current.crop.code : null);
  const manage = editIssue || editCrop || access.can_validate;
  // Lot 30B : un agronome simple propose ; valider ou retirer est réservé aux principaux.
  const validator = Boolean(access.can_validate);
  const page = issue.id;
  const missingCrops = allCrops.filter((c) => !crops.some((ic) => ic.crop.id === c.id));
  const missingZones = current ? zones.filter((z) => !current.zones.some((zc) => zc.zone.id === z.id)) : [];

  // Lot 34 : chaque formulaire s'ouvre en page entière (?formulaire=…), sans fenêtre surgissante.
  const here = `/connaissances/${issue.id}${current ? `?culture=${current.crop.code}` : ""}`;
  const formHref = (key: string) =>
    `/connaissances/${issue.id}?${current ? `culture=${current.crop.code}&` : ""}formulaire=${key}`;
  const zoneOptions = zones.map((z) => ({ value: z.id, label: z.name }));
  const forms: Record<string, EntryProps> & { probleme: EntryProps; culture: EntryProps } = {
    probleme: {
      kind: "issue",
      title: "Modifier le problème",
      trigger: "Modifier",
      values: issue as unknown as Record<string, unknown>,
      hidden: { id: issue.id, issue_page: page },
      canValidate: validator,
    },
    culture: {
      kind: "crop",
      title: "Ajouter une culture",
      description: "Comment reconnaître ce problème sur cette culture.",
      trigger: "Culture",
      triggerVariant: "ghost",
      hidden: { issue: issue.id, issue_page: page },
      pickers: [{ name: "crop", label: "Culture", options: missingCrops.map((c) => ({ value: c.id, label: c.name_fr })), required: true }],
      canValidate: validator,
    },
  };
  if (current) {
    forms.zone = {
      kind: "zone",
      title: `Ajouter une zone · ${current.crop.name_fr}`,
      trigger: "Zone",
      hidden: { issue_crop: current.id, issue_page: page },
      pickers: [{ name: "zone", label: "Zone", options: missingZones.map((z) => ({ value: z.id, label: z.name })), required: true }],
      canValidate: validator,
    };
    forms.conduite = {
      kind: "protocol",
      title: `Nouvelle conduite à tenir · ${current.crop.name_fr}`,
      description: "Biologique d'abord. Le produit commercial sera choisi dans le catalogue homologué.",
      trigger: "Conduite à tenir",
      hidden: { issue_crop: current.id, issue_page: page },
      pickers: [{ name: "zone", label: "Zone", options: zoneOptions }],
      canValidate: validator,
    };
    forms[`culture-${current.id}`] = {
      kind: "crop",
      title: `Reconnaître sur ${current.crop.name_fr.toLowerCase()}`,
      trigger: "Modifier",
      values: current as unknown as Record<string, unknown>,
      hidden: { id: current.id, issue_page: page },
      pickers: [
        { name: "look_alikes", label: "À ne pas confondre avec", options: others, multiple: true, value: current.look_alikes.map((l) => l.id) },
      ],
      canValidate: validator,
    };
    for (const z of current.zones)
      forms[`zone-${z.id}`] = {
        kind: "zone",
        title: `Contexte · ${z.zone.name}`,
        trigger: "Modifier",
        values: z as unknown as Record<string, unknown>,
        hidden: { id: z.id, issue_page: page },
        canValidate: validator,
      };
    for (const pr of current.protocols)
      forms[`conduite-${pr.id}`] = {
        kind: "protocol",
        title: "Modifier la conduite à tenir",
        trigger: "Modifier",
        values: pr as unknown as Record<string, unknown>,
        hidden: { id: pr.id, issue_page: page },
        pickers: [{ name: "zone", label: "Zone", options: zoneOptions, value: pr.zone?.id ?? "" }],
        canValidate: validator,
      };
  }
  const opened = (editIssue || editCrop) && sp.formulaire ? forms[sp.formulaire] : undefined;
  if (opened)
    return (
      <KnowledgeShell breadcrumbs={["Base de connaissances", issue.name_fr, opened.title]}>
        <PageHeader context={issue.name_fr} title={opened.title} description={opened.description} />
        <EntryDialog {...opened} page={{ back: here }} />
      </KnowledgeShell>
    );

  return (
    <KnowledgeShell breadcrumbs={["Base de connaissances", issue.name_fr]}>
      <Link href="/connaissances" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Base de connaissances
      </Link>

      <Card className="mt-3 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-subtle px-2 py-0.5 text-[12.5px] font-semibold">{ISSUE_TYPES[issue.issue_type] ?? issue.issue_type}</span>
              <span className="tabular font-mono text-[12.5px] text-muted">{issue.code}</span>
              <Status status={issue.validation_status} />
            </div>
            <h1 className="mt-2 text-[28px] leading-9 font-bold tracking-tight">{issue.name_fr}</h1>
            {issue.scientific_name ? <p className="text-[15px] text-muted italic">{issue.scientific_name}</p> : null}
            {issue.name_wo || issue.name_ff ? (
              <p className="mt-1 text-[13.5px] text-muted">
                {[issue.name_wo && `Wolof : ${issue.name_wo}`, issue.name_ff && `Pulaar : ${issue.name_ff}`].filter(Boolean).join(" · ")}
              </p>
            ) : null}
            <div className="mt-1">
              <ValidatedBy name={issue.validated_by} at={issue.validated_at} />
            </div>
          </div>
          {manage ? (
            <div className="flex flex-wrap items-center gap-2">
              {validator ? <Decisions kind="issue" id={issue.id} status={issue.validation_status} issuePage={page} /> : null}
              {editIssue ? <EntryDialog {...forms.probleme} href={formHref("probleme")} /> : null}
            </div>
          ) : null}
        </div>
        {issue.description || issue.sources ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {issue.description ? <Block label="Description">{issue.description}</Block> : null}
            {issue.sources ? <Block label="Sources">{issue.sources}</Block> : null}
          </div>
        ) : null}
      </Card>

      <nav aria-label="Cultures" className="mt-6 flex flex-wrap items-center gap-1 border-b border-line">
        {crops.map((c) => {
          const active = c.id === current?.id;
          return (
            <Link
              key={c.id}
              href={`/connaissances/${issue.id}?culture=${c.crop.code}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[14px] font-bold",
                active ? "border-gold text-ink" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {c.crop.name_fr}
              <span
                aria-hidden
                className={cn(
                  "size-2 rounded-full",
                  c.validation_status === "validated" ? "bg-leaf" : c.validation_status === "draft" ? "bg-gold" : "bg-line-strong",
                )}
              />
            </Link>
          );
        })}
        {canEdit(access, "knowledge") && missingCrops.length ? (
          <span className="ml-auto pb-1.5">
            <EntryDialog {...forms.culture} href={formHref("culture")} />
          </span>
        ) : null}
      </nav>

      {current ? (
        <div className="mt-5 space-y-6">
          <Recognition ic={current} manage={manage} validator={validator} page={page} form={editCrop ? forms[`culture-${current.id}`] : undefined} href={formHref(`culture-${current.id}`)} />

          <section aria-labelledby="zones">
            <div className="flex items-center justify-between gap-3">
              <h2 id="zones" className="flex items-center gap-2 text-[18px] font-bold">
                <MapPinned className="size-5 text-forest" aria-hidden /> Par zone
              </h2>
              {editCrop && missingZones.length ? (
                forms.zone ? <EntryDialog {...forms.zone} href={formHref("zone")} /> : null
              ) : null}
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              {current.zones.length ? (
                current.zones.map((z) => <ZoneCard key={z.id} z={z} manage={manage} validator={validator} page={page} form={editCrop ? forms[`zone-${z.id}`] : undefined} href={formHref(`zone-${z.id}`)} />)
              ) : (
                <p className="text-[14px] text-muted">Aucune zone renseignée pour cette culture.</p>
              )}
            </div>
          </section>

          <section aria-labelledby="conduite">
            <div className="flex items-center justify-between gap-3">
              <h2 id="conduite" className="flex items-center gap-2 text-[18px] font-bold">
                <ShieldAlert className="size-5 text-forest" aria-hidden /> Conduite à tenir
              </h2>
              {editCrop ? (
                forms.conduite ? <EntryDialog {...forms.conduite} href={formHref("conduite")} /> : null
              ) : null}
            </div>
            <div className="mt-3 space-y-3">
              {current.protocols.length ? (
                current.protocols.map((p) => <ProtocolCard key={p.id} p={p} manage={manage} validator={validator} page={page} form={editCrop ? forms[`conduite-${p.id}`] : undefined} href={formHref(`conduite-${p.id}`)} />)
              ) : (
                <Card className="px-5 py-6 text-[14px] text-muted">
                  Aucune conduite à tenir documentée pour cette culture. À compléter par l&apos;agronome.
                </Card>
              )}
            </div>
          </section>
        </div>
      ) : (
        <Card className="mt-5 px-5 py-6 text-[14px] text-muted">Aucune culture renseignée pour ce problème.</Card>
      )}

      <section aria-labelledby="historique" className="mt-8">
        <h2 id="historique" className="flex items-center gap-2 text-[18px] font-bold">
          <History className="size-5 text-forest" aria-hidden /> Historique
        </h2>
        <Card className="mt-3 divide-y divide-line">
          {(history.data ?? []).slice(0, 40).map((h) => (
            <div key={h.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3 text-[13.5px]">
              <span className="tabular w-36 shrink-0 font-mono text-[12.5px] text-muted">
                {new Date(h.at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}
              </span>
              <span className="font-semibold">{h.action_label}</span>
              <span className="text-muted">{ENTITY_LABELS[h.entity] ?? h.entity}</span>
              {Object.keys(h.changes).length && h.action === "updated" ? (
                <span className="text-muted">· {Object.keys(h.changes).map((k) => FIELD_LABELS[k] ?? k).join(", ")}</span>
              ) : null}
              <span className="ml-auto text-muted">{h.author ?? "Import"}</span>
              {h.comment ? <p className="basis-full text-[13px] text-muted">« {h.comment} »</p> : null}
            </div>
          ))}
        </Card>
      </section>
    </KnowledgeShell>
  );
}

function Recognition({ ic, manage, validator, page, form, href }: { ic: IssueCrop; manage: boolean; validator: boolean; page: string; form?: EntryProps; href: string }) {
  const organs: [string, string | undefined][] = [
    ["Feuilles", ic.symptoms_leaves],
    ["Tiges, collet, gaines", ic.symptoms_stems],
    ["Fruits, grains, bulbes", ic.symptoms_fruits],
    ["Racines", ic.symptoms_roots],
    ["Plante entière, parcelle", ic.symptoms_plant],
  ];
  const filled = organs.filter(([, v]) => v);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[18px] font-bold">
            <Stethoscope className="size-5 text-forest" aria-hidden /> Reconnaître sur {ic.crop.name_fr.toLowerCase()}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Status status={ic.validation_status} />
            {ic.crop.is_ai_supported ? null : <span className="text-[12.5px] text-muted">Culture hors diagnostic IA (MVP)</span>}
            <ValidatedBy name={ic.validated_by} at={ic.validated_at} />
          </div>
        </div>
        {manage ? (
          <div className="flex flex-wrap items-center gap-2">
            {validator ? <Decisions kind="crop" id={ic.id} status={ic.validation_status} issuePage={page} /> : null}
            {form ? <EntryDialog {...form} href={href} /> : null}
          </div>
        ) : null}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {filled.length ? (
          filled.map(([label, value]) => (
            <Block key={label} label={label}>
              {value}
            </Block>
          ))
        ) : (
          <p className="text-[14px] text-muted">Symptômes à décrire.</p>
        )}
        {ic.distinguishing ? <Block label="Comment le distinguer">{ic.distinguishing}</Block> : null}
        {ic.sensitive_stages ? <Block label="Stades sensibles">{ic.sensitive_stages}</Block> : null}
      </div>
      {ic.look_alikes.length ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px]">
          <span className="font-semibold text-muted">À ne pas confondre avec</span>
          {ic.look_alikes.map((l) => (
            <Link key={l.id} href={`/connaissances/${l.id}`} className="rounded-lg border border-line px-2.5 py-1 font-semibold hover:border-forest hover:text-forest">
              {l.label}
            </Link>
          ))}
        </div>
      ) : null}
      {ic.photo_guidance ? (
        <p className="mt-3 flex items-start gap-2 text-[13.5px] text-muted">
          <Camera className="mt-0.5 size-4 shrink-0" aria-hidden /> {ic.photo_guidance}
        </p>
      ) : null}
    </Card>
  );
}

function ZoneCard({ z, manage, validator, page, form, href }: { z: ZoneContext; manage: boolean; validator: boolean; page: string; form?: EntryProps; href: string }) {
  const months = new Set((z.risk_months ?? []) as number[]);
  const seasons = (z.risk_seasons ?? []) as string[];
  const doubtful = z.presence === "doubtful" || z.presence === "absent";
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[16px] font-bold">{z.zone.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className={cn("rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold", doubtful ? "bg-warning-bg text-[#8a5a00]" : "bg-brand-50 text-success")}>
              {PRESENCE[z.presence ?? "unknown"]}
            </span>
            {z.importance && z.importance !== "unknown" ? <span className="text-[12.5px] text-muted">Importance : {IMPORTANCE[z.importance]}</span> : null}
            <Status status={z.validation_status} />
          </div>
        </div>
        {manage ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {validator ? <Decisions kind="zone" id={z.id} status={z.validation_status} issuePage={page} /> : null}
            {form ? <EntryDialog {...form} href={href} /> : null}
          </div>
        ) : null}
      </div>
      {seasons.length ? (
        <p className="mt-3 text-[13.5px]">
          <span className="font-semibold text-muted">Saisons à risque : </span>
          {seasons.map((s) => SEASONS_RISK[s] ?? s).join(", ")}
        </p>
      ) : null}
      {months.size ? (
        <ol aria-label="Mois à risque" className="mt-2 grid grid-cols-12 gap-1">
          {MONTHS.map((m, i) => (
            <li
              key={m}
              className={cn("rounded py-1 text-center text-[10.5px] font-semibold", months.has(i + 1) ? "bg-gold text-deep" : "bg-subtle text-muted")}
            >
              {m}
            </li>
          ))}
        </ol>
      ) : null}
      {z.favorable_conditions ? <p className="mt-3 text-[13.5px] whitespace-pre-line">{z.favorable_conditions}</p> : null}
      {z.field_notes ? <p className="mt-3 text-[13.5px] whitespace-pre-line text-muted">{z.field_notes}</p> : null}
    </Card>
  );
}

function ProtocolCard({ p, manage, validator, page, form, href }: { p: Protocol; manage: boolean; validator: boolean; page: string; form?: EntryProps; href: string }) {
  const blocks: [string, string | undefined][] = [
    ["Signes à ce niveau", p.severity_signs],
    ["Stades", p.stages],
    ["Prévention", p.prevention],
    ["Mesures culturales", p.cultural_control],
    ["Option biologique", p.biological_option],
    ["Option chimique (matière active)", p.chemical_option],
    ["Dose indicative", p.dose_note],
    ["Mode d'application", p.application_method],
    ["Suivi", p.monitoring],
    ["Durée", p.treatment_duration],
    ["Disponibilité", p.availability_note],
  ];
  const chemical = Boolean(p.chemical_option);
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-3 py-1 text-[13px] font-bold", SEVERITY_STYLE[p.severity ?? "low"])}>
            Gravité {SEVERITY[p.severity ?? "low"]?.toLowerCase()}
          </span>
          <span className="text-[13px] font-semibold">{URGENCY[p.urgency ?? "watch"]}</span>
          {p.intervention_delay ? <span className="text-[13px] text-muted">· {p.intervention_delay}</span> : null}
          <span className="text-[13px] text-muted">· {p.zone?.name ?? "Toutes les zones"}</span>
          <Status status={p.validation_status} />
        </div>
        {manage ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {validator ? <Decisions kind="protocol" id={p.id} status={p.validation_status} issuePage={page} /> : null}
            {form ? <EntryDialog {...form} href={href} /> : null}
          </div>
        ) : null}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {blocks
          .filter(([, v]) => v)
          .map(([label, value]) => (
            <Block key={label} label={label}>
              {value}
            </Block>
          ))}
        {chemical && !p.safety_note ? (
          <Block label="Sécurité" tone="warn">
            À renseigner : délai avant récolte et équipements de protection.
          </Block>
        ) : p.safety_note ? (
          <Block label="Sécurité">{p.safety_note}</Block>
        ) : null}
      </div>
    </Card>
  );
}
