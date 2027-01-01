import { Eye, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { StatusPill } from "@/components/list-toolbar";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { getApi } from "@/lib/api/client";
import { ITINERARY_STATUS, offsetLabel } from "@/lib/itineraries";
import { canEdit, getKnowledgeAccess } from "@/lib/knowledge";

import { KnowledgeShell } from "../../shell";
import {
  DecisionButton,
  HeaderButton,
  type Options,
  StepsEditor,
} from "../itinerary-editor";

export const metadata: Metadata = { title: "Itinéraire technique" };

export default async function ItineraryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const access = await getKnowledgeAccess();
  const api = await getApi();
  const [res, opts] = await Promise.all([
    api.GET("/api/v1/knowledge/itineraries/{id}/", {
      params: { path: { id } },
    }),
    api.GET("/api/v1/knowledge/itinerary-options/"),
  ]);
  const it = res.data;
  if (!it) notFound();
  const options: Options = opts.data ?? {
    crops: [],
    zones: [],
    seasons: [],
    kinds: [],
    anchors: [],
  };
  const st = ITINERARY_STATUS[it.status] ?? {
    label: it.status,
    tone: "neutral" as const,
  };
  const draft = it.status === "draft";
  // Lot 42 : seulement avec une tâche « Itinéraire » sur cette culture.
  const mine = canEdit(access, "itinerary", it.crop.code);
  const editable = draft && mine;

  return (
    <KnowledgeShell
      breadcrumbs={["Itinéraires techniques", it.name]}
      activeHref="/connaissances/itineraires"
    >
      <PageHeader
        back={{ href: "/connaissances/itineraires", label: "Itinéraires techniques" }}
        context={`${it.crop.name_fr} · ${it.zone?.name ?? "Toutes les zones"} · ${it.season_label}`}
        title={`${it.name} · v${it.version}`}
        description={it.summary || undefined}
        actions={
          <div className="flex flex-wrap items-start gap-2">
            <StatusPill tone={st.tone}>{st.label}</StatusPill>
            {editable ? (
              <HeaderButton
                value={{
                  id: it.id,
                  name: it.name,
                  crop: it.crop.code,
                  zone: it.zone?.code ?? "",
                  season_type: it.season_type,
                  summary: it.summary,
                  source: it.source,
                }}
                options={options}
              />
            ) : null}
            {mine &&
            it.status === "validated" &&
            !it.draft_successor ? (
              <DecisionButton
                id={it.id}
                decision="new-version"
                label="Nouvelle version"
                variant="secondary"
                confirm="Ouvrir une nouvelle version en brouillon ? L'actuelle reste suivie jusqu'à la validation de la nouvelle ; les cycles commencés gardent leur version."
              />
            ) : null}
            {access.can_validate && it.status !== "retired" ? (
              <DecisionButton
                id={it.id}
                decision="retire"
                label="Retirer"
                variant="ghost"
                confirm="Retirer cet itinéraire ? Il ne sera plus proposé aux nouveaux cycles. Les cycles qui le suivent le gardent."
              />
            ) : null}
          </div>
        }
      />
      <p className="mt-2 text-[13px] text-muted">
        {it.source ? `Source : ${it.source}. ` : ""}
        {it.validated_at
          ? `Validé le ${new Date(it.validated_at).toLocaleDateString("fr-FR")}${it.validated_by_name ? ` par ${it.validated_by_name}` : ""}. `
          : ""}
        {it.cycles_count} cycle{it.cycles_count > 1 ? "s" : ""} suivent cette
        version.
      </p>
      {it.draft_successor ? (
        <Alert tone="info" className="mt-4">
          <span>
            Une nouvelle version est en préparation.{" "}
            <Link
              href={`/connaissances/itineraires/${it.draft_successor}`}
              className="font-semibold underline"
            >
              Ouvrir le brouillon
            </Link>
          </span>
        </Alert>
      ) : null}
      {draft && !mine ? (
        <Alert tone="info" className="mt-4">
          Brouillon en préparation par l&apos;agronome chargé de cet itinéraire.
        </Alert>
      ) : null}

      <div className="mt-6">
        {editable ? (
          <StepsEditor
            id={it.id}
            options={options}
            canValidate={Boolean(access.can_validate)}
            initial={it.steps.map((s) => ({
              key: s.id,
              title: s.title,
              instructions: s.instructions,
              kind: s.kind,
              anchor: s.anchor,
              day_offset: s.day_offset,
              window_days: s.window_days,
              is_key: s.is_key,
              watch: s.watch,
              inputs: s.inputs,
            }))}
          />
        ) : (
          <section aria-label="Étapes">
            <h2 className="mb-3 text-[16px] font-semibold">
              Étapes{" "}
              <span className="font-normal text-muted">
                · {it.steps.length}
              </span>
            </h2>
            <Card className="overflow-hidden">
              <ol>
                {it.steps.map((s) => (
                  <li
                    key={s.id}
                    className="grid grid-cols-[150px_minmax(0,1fr)] gap-x-4 border-b border-line px-5 py-3.5 last:border-0"
                  >
                    <span className="text-[13px] text-muted">
                      {offsetLabel(s.day_offset, s.anchor)}
                      <span className="block text-[12px]">
                        ± {s.window_days} j
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold">
                        {s.title}
                        {s.is_key ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#8a5a00]">
                            <KeyRound className="size-3.5" aria-hidden />
                            étape clé
                          </span>
                        ) : null}
                        {s.watch ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-forest">
                            <Eye className="size-3.5" aria-hidden />
                            à surveiller · diagnostic du producteur
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-[13px] text-muted">
                        {s.kind_label}
                        {s.inputs ? ` · ${s.inputs}` : ""}
                      </span>
                      {s.instructions ? (
                        <span className="mt-1 block text-[13.5px]">
                          {s.instructions}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ol>
            </Card>
          </section>
        )}
      </div>
    </KnowledgeShell>
  );
}
