import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Bot,
  Camera,
  MapPin,
  RefreshCw,
  Sprout,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import {
  DIAGNOSTIC_STATUS,
  FOLLOWUP_OUTCOMES,
  IMAGE_QUALITY,
  confidenceLabel,
  waited,
} from "@/lib/diagnostics";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { cn } from "@/lib/utils";

import { assignDiagnostic, reanalyseDiagnostic } from "../actions";
import { DiagnosticsShell } from "../shell";
import { DecisionForm, type Option, type ProductOption } from "./decision-form";
import { AttachDossier } from "./attach-dossier";
import { Discussion } from "./discussion";
import { FollowupForm } from "./followup-form";
import { RecommendationCard } from "./recommendation-card";

export const metadata: Metadata = { title: "Diagnostic à examiner" };

export default async function DiagnosticReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const access = await getKnowledgeAccess();
  if (!access.can_manage) redirect("/diagnostics");
  const api = await getApi();
  const [{ data: d }, dossiers, talk, team] = await Promise.all([
    api.GET("/api/v1/diagnostic-reviews/{id}/", { params: { path: { id } } }),
    api.GET("/api/v1/research/dossiers/"),
    // Lot 38 : discussion interne et collègues à qui demander un avis.
    api.GET("/api/v1/diagnostic-reviews/{id}/discussion/", {
      params: { path: { id } },
    }),
    api.GET("/api/v1/diagnostic-discussion/colleagues/"),
  ]);
  if (!d) notFound();
  const openDossiers = (dossiers.data?.results ?? [])
    .filter((x) => x.status !== "closed")
    .map((x) => ({ id: x.id, title: x.title }));
  const a = d.analysis;
  const o = d.observation as {
    observed_at: string;
    observation_type: string;
    observed_stage: string;
    severity: string;
    symptoms: string[];
    affected_share: string;
    description: string;
  };
  const open = d.status === "to_review";
  const busy = d.status === "queued" || d.status === "analysing";
  const status = DIAGNOSTIC_STATUS[d.status ?? ""];

  return (
    <DiagnosticsShell
      breadcrumbs={["Diagnostics", d.parcel.agroid ?? "Demande"]}
    >
      <Link
        href="/diagnostics"
        className="inline-flex items-center gap-1.5 text-[13px] font-bold text-forest hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> File des diagnostics
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] leading-9 sm:text-[32px] sm:leading-10">
          {d.crop ?? "Culture non précisée"}
        </h1>
        <StatusPill tone={status?.tone ?? "neutral"}>
          {status?.label ?? d.status_label}
        </StatusPill>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-4" aria-hidden />{" "}
          {d.zone ?? "Zone non déterminée"}
        </span>
        <span className="tabular font-mono">
          {d.parcel.agroid ?? "AgroID en attente"}
        </span>
        <span>{d.space}</span>
        <span className="inline-flex items-center gap-1.5">
          <UserRound className="size-4" aria-hidden /> {d.requested_by_name} ·
          il y a {waited(d.created_at)}
        </span>
      </p>

      {d.crop_check.status === "mismatch" ||
      d.crop_check.status === "corrected" ||
      d.detached ||
      d.crop_check.unusual_in_zone ? (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-warning-bg px-4 py-3 text-[14px] text-[#8a5a00]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {d.crop_check.status === "mismatch"
              ? `La photo semble montrer ${(d.crop_check.detected_crop ?? "une autre plante").toLowerCase()} : le demandeur doit confirmer la culture (déclarée : ${(d.crop_check.declared_crop ?? "—").toLowerCase()}).`
              : d.crop_check.status === "corrected"
                ? `Culture corrigée par le demandeur : ${(d.crop_check.declared_crop ?? "—").toLowerCase()} → ${(d.crop ?? "—").toLowerCase()}.`
                : d.detached
                  ? "Diagnostic à part : la photo ne correspond pas à la culture de la parcelle. Il n'entre pas dans son historique."
                  : ""}
            {d.crop_check.unusual_in_zone
              ? " Cette culture n'a aucune fiche connue dans la zone : à vérifier."
              : ""}
          </span>
        </p>
      ) : null}
      {d.ai_tier === "high" && d.provisional_issue ? (
        <p className="mt-3 rounded-xl border border-line bg-surface px-4 py-3 text-[13.5px]">
          <span className="font-bold">
            Premiers conseils déjà envoyés au demandeur
          </span>{" "}
          (confiance haute, sans produit) : {d.provisional_issue.name_fr}{" "}
          probable. Votre décision les remplace.
        </p>
      ) : null}

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-3">
            {d.photos.length ? (
              <ul
                className={cn(
                  "grid gap-2",
                  d.photos.length > 1 && "sm:grid-cols-2",
                )}
              >
                {d.photos.map((f, i) => (
                  <li
                    key={f}
                    className={cn(
                      i === 0 && d.photos.length > 2 && "sm:col-span-2",
                    )}
                  >
                    <a
                      href={`/diagnostics/${d.id}/photos/${f}`}
                      target="_blank"
                      rel="noopener"
                      className="block overflow-hidden rounded-xl bg-deep focus-visible:outline-2 focus-visible:outline-gold"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- photo privée, servie par le Web OS */}
                      <img
                        src={`/diagnostics/${d.id}/photos/${f}`}
                        alt={`Photo ${i + 1} de l'observation`}
                        className={cn(
                          "w-full object-cover",
                          i === 0 ? "max-h-[520px]" : "aspect-[4/3]",
                        )}
                      />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 p-4 text-[14px] text-muted">
                <Camera className="size-4" aria-hidden /> Aucune photo lisible.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-[16px]">Sur le terrain</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-2.5 text-[14px]">
              <dt className="font-semibold text-muted">Relevé le</dt>
              <dd>
                {new Date(o.observed_at).toLocaleString("fr-FR", {
                  dateStyle: "long",
                  timeStyle: "short",
                })}
              </dd>
              <dt className="inline-flex items-center gap-1.5 font-semibold text-muted">
                <Sprout className="size-4" aria-hidden /> Stade
              </dt>
              <dd>{o.observed_stage || "—"}</dd>
              {d.plant_part_label ? (
                <>
                  <dt className="font-semibold text-muted">
                    Partie photographiée
                  </dt>
                  <dd>{d.plant_part_label}</dd>
                </>
              ) : null}
              {o.severity ? (
                <>
                  <dt className="font-semibold text-muted">Gravité</dt>
                  <dd>{o.severity}</dd>
                </>
              ) : null}
              {o.affected_share ? (
                <>
                  <dt className="font-semibold text-muted">Part touchée</dt>
                  <dd>{o.affected_share}</dd>
                </>
              ) : null}
            </dl>
            {o.symptoms.length ? (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {o.symptoms.map((s) => (
                  <li
                    key={s}
                    className="rounded-lg bg-brand-50 px-2.5 py-1 text-[13px] font-semibold text-forest"
                  >
                    {s}
                  </li>
                ))}
              </ul>
            ) : null}
            {o.description || d.question ? (
              <p className="mt-4 text-[14.5px] leading-6">
                « {d.question || o.description} »
              </p>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-[16px]">
                <Bot className="size-5 text-forest" aria-hidden /> Proposition
                de l&apos;IA
              </h2>
              {open ? (
                <form action={reanalyseDiagnostic}>
                  <input type="hidden" name="id" value={d.id} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 text-[13px] font-bold text-forest hover:underline"
                  >
                    <RefreshCw className="size-3.5" aria-hidden /> Relancer
                  </button>
                </form>
              ) : null}
            </div>
            {busy ? (
              <p className="mt-3 text-[14px] text-muted">
                Analyse en cours. Rechargez la page dans un instant.
              </p>
            ) : !a ? (
              <p className="mt-3 text-[14px] text-muted">
                Pas encore d&apos;analyse.
              </p>
            ) : a.status !== "succeeded" ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl bg-warning-bg px-3 py-2.5 text-[13.5px] text-[#8a5a00]">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {a.error || "Analyse indisponible : examinez les photos."}
              </p>
            ) : (
              <>
                <p className="mt-2 text-[12.5px] font-semibold text-muted">
                  {IMAGE_QUALITY[a.image_quality ?? ""] ?? a.image_quality} ·{" "}
                  {a.model_name}
                </p>
                <p className="mt-3 text-[14.5px] leading-6">{a.summary}</p>
                {a.candidates.length ? (
                  <ol className="mt-4 space-y-3">
                    {a.candidates.map((c, i) => {
                      const pct = Math.round(
                        Math.min(1, Math.max(0, Number(c.confidence) || 0)) *
                          100,
                      );
                      return (
                        <li
                          key={String(c.code)}
                          className="rounded-xl border border-line p-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[14.5px] font-bold">
                              {i + 1}.{" "}
                              {(c.issue as { name_fr?: string } | null)
                                ?.name_fr ?? String(c.code)}
                            </p>
                            <span className="tabular font-mono text-[13px] font-semibold">
                              {confidenceLabel(c.confidence)}
                            </span>
                          </div>
                          <div
                            className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle"
                            aria-hidden
                          >
                            <div
                              className={cn(
                                "h-full rounded-full",
                                i === 0 ? "bg-forest" : "bg-line-strong",
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          {!c.validated ? (
                            <p className="mt-2 text-[12.5px] font-semibold text-[#8a5a00]">
                              Fiche encore à valider dans la base
                            </p>
                          ) : null}
                          {(c.issue as { id?: string } | null)?.id ? (
                            <Link
                              href={`/connaissances/${(c.issue as { id: string }).id}`}
                              className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-forest hover:underline"
                            >
                              <BookOpen className="size-3.5" aria-hidden />{" "}
                              Ouvrir la fiche
                            </Link>
                          ) : null}
                          <SignList
                            title="Ce qui le soutient"
                            items={c.supporting_signs as string[]}
                          />
                          <SignList
                            title="Ce qui manque ou contredit"
                            items={c.missing_or_contradicting as string[]}
                          />
                          <SignList
                            title="Confusions possibles"
                            items={c.possible_confusions as string[]}
                          />
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="mt-3 text-[14px] text-muted">
                    Aucun problème de la base ne correspond selon l&apos;IA.{" "}
                    <Link
                      href="/connaissances?formulaire=nouveau"
                      className="font-bold text-forest hover:underline"
                    >
                      Créer une fiche
                    </Link>
                  </p>
                )}
                {a.photo_advice ? (
                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface px-3 py-2.5 text-[13.5px]">
                    <Camera
                      className="mt-0.5 size-4 shrink-0 text-muted"
                      aria-hidden
                    />{" "}
                    {a.photo_advice}
                  </p>
                ) : null}
              </>
            )}
          </Card>

          {a?.status === "succeeded" && a.recommendation ? (
            <RecommendationCard rec={a.recommendation} />
          ) : null}

          {open || busy ? (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-[14px]">
                {d.assigned_to_me ? (
                  <span className="font-bold text-forest">
                    Vous vous en occupez.
                  </span>
                ) : d.assigned_to_name ? (
                  <>
                    Proposée à{" "}
                    <span className="font-bold">{d.assigned_to_name}</span>
                  </>
                ) : (
                  <span className="text-muted">
                    Personne ne s&apos;en occupe encore.
                  </span>
                )}
              </p>
              <form action={assignDiagnostic}>
                <input type="hidden" name="id" value={d.id} />
                <input
                  type="hidden"
                  name="op"
                  value={d.assigned_to_me ? "release" : "claim"}
                />
                <button
                  type="submit"
                  className={cn(
                    "inline-flex h-9 items-center rounded-xl px-3.5 text-[13.5px] font-bold",
                    d.assigned_to_me
                      ? "border border-line-strong hover:bg-surface"
                      : "bg-gold text-deep hover:opacity-90",
                  )}
                >
                  {d.assigned_to_me
                    ? "Remettre dans la file"
                    : "Je m'en occupe"}
                </button>
              </form>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="text-[16px]">Votre décision</h2>
            {open ? (
              <div className="mt-4">
                <DecisionForm
                  id={d.id}
                  options={d.options as unknown as Option[]}
                  products={d.product_options as unknown as ProductOption[]}
                />
              </div>
            ) : busy ? (
              <p className="mt-3 text-[14px] text-muted">
                Possible dès la fin de l&apos;analyse.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-[14px]">
                <p className="font-semibold">
                  {d.issue ? (
                    <Link
                      href={`/connaissances/${d.issue.id}`}
                      className="hover:underline"
                    >
                      {d.issue.name_fr}
                    </Link>
                  ) : (
                    "Demande close sans diagnostic"
                  )}
                </p>
                {d.advice ? <p className="leading-6">« {d.advice} »</p> : null}
                {d.reviews.map((r) => (
                  <p key={r.id} className="text-[13px] text-muted">
                    {r.decision_label} par {r.reviewer_name}, le{" "}
                    {new Date(r.created_at).toLocaleString("fr-FR", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    {r.note ? ` — ${r.note}` : ""}
                  </p>
                ))}
              </div>
            )}
          </Card>

          <Discussion
            id={d.id}
            messages={talk.data?.messages ?? []}
            consultations={talk.data?.consultations ?? []}
            colleagues={team.data ?? []}
          />

          <Card className="p-5">
            <h2 className="text-[16px]">Recherche</h2>
            <p className="mt-1 text-[13px] text-muted">
              Rattachez ce cas à un dossier pour le suivre et le citer dans un
              rapport.
            </p>
            <AttachDossier diagnostic={d.id} dossiers={openDossiers} />
          </Card>

          {d.status === "validated" ? (
            <Card className="p-5">
              <h2 className="text-[16px]">Suivi à 7 jours</h2>
              {d.followup_outcome ? (
                <p className="mt-3 text-[14px]">
                  <span className="font-bold">
                    {Object.fromEntries(FOLLOWUP_OUTCOMES)[
                      d.followup_outcome
                    ] ?? d.followup_outcome}
                  </span>
                  {d.followup_note ? (
                    <span className="block text-muted">
                      « {d.followup_note} »
                    </span>
                  ) : null}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-[13.5px] text-muted">
                    {d.followup_due && new Date(d.followup_due) > new Date()
                      ? `À faire à partir du ${new Date(d.followup_due).toLocaleDateString("fr-FR")}, après des nouvelles de l'agent.`
                      : "Demandez des nouvelles à l'agent, puis notez le résultat : il mesure l'efficacité des conduites à tenir."}
                  </p>
                  <FollowupForm id={d.id} />
                </>
              )}
            </Card>
          ) : null}
        </div>
      </div>
    </DiagnosticsShell>
  );
}

function SignList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-2">
      <p className="text-[12px] font-bold text-muted">{title}</p>
      <ul className="mt-0.5 list-disc pl-5 text-[13.5px] leading-5">
        {items.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}
