import {
  CloudSun,
  ExternalLink,
  Layers,
  ShieldCheck,
  Sprout,
  TrendingDown,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AppShell, PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { getApi } from "@/lib/api/client";
import { getKnowledgeAccess } from "@/lib/knowledge";
import { COOPERATIVE_NAV } from "@/lib/navigation";
import { loadOrgContext } from "@/lib/org-context";
import { formatArea } from "@/lib/parcels";
import { cn } from "@/lib/utils";
import { formatIndex, shortDate } from "@/lib/vegetation";

import { recordOutcome, reviewSignal, sendSignal } from "./actions";

export const metadata: Metadata = { title: "Alertes satellite · Agronome" };

type Signal = components["schemas"]["Signal"];

const SEVERITY: Record<string, { label: string; tone: string }> = {
  urgent: { label: "Urgent", tone: "bg-danger-bg text-danger" },
  important: { label: "Important", tone: "bg-warning-bg text-warning" },
  watch: { label: "À surveiller", tone: "bg-surface text-muted" },
};
const CONFIDENCE: Record<string, string> = {
  high: "confiance élevée",
  medium: "confiance moyenne",
  low: "confiance faible",
};
const STATUSES = [
  ["pending", "À valider"],
  ["validated", "Validées"],
  ["rejected", "Rejetées"],
] as const;

function parcelLine(s: Signal) {
  return [
    s.parcel.local_name || s.parcel.agroid || "Parcelle",
    s.crop.toLowerCase(),
    s.parcel.area_m2 ? formatArea(String(s.parcel.area_m2)) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Lot 44C (maquette 04) : alertes du moteur satellite, à valider ou rejeter. Première campagne
 * en mode observation : valider n'envoie rien au producteur (lot 44D).
 */
export default async function SatelliteAlertsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const access = await getKnowledgeAccess();
  if (!access.can_view) redirect("/tableau-de-bord");
  const sp = await searchParams;
  const status = STATUSES.some(([k]) => k === sp.statut)
    ? (sp.statut as string)
    : "pending";
  const ctx = await loadOrgContext();
  const api = await getApi();
  const { data } = await api.GET("/api/v1/satellite/signals/", {
    params: {
      query: {
        status: status as "pending" | "validated" | "rejected",
        selected: sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? sp.id : undefined,
      },
    },
  });
  // Lendemain : date proposée pour la visite de l'agent.
  const tomorrow = new Date(Date.parse(new Date().toISOString()) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  const signals = data?.results ?? [];
  const selected = signals.find((s) => s.id === sp.id) ?? signals[0] ?? null;
  const stats = data?.stats;
  const reasons = (data?.reject_reasons ?? []) as {
    code: string;
    label: string;
  }[];
  const base = (extra: Record<string, string>) =>
    `/agronome/satellite?${new URLSearchParams({ statut: status, ...extra })}`;

  return (
    <AppShell
      nav={COOPERATIVE_NAV}
      activeHref="/agronome/satellite"
      workspace={ctx.shell.workspace}
      user={ctx.shell.user}
      breadcrumbs={[ctx.shell.workspace.name, "Alertes satellite"]}
      search={null}
    >
      <PageHeader
        context="Sentinel-2 · règles R1 à R7"
        title="Alertes satellite"
        description="Constats du moteur sur les parcelles de vos coopératives : validez ceux qui tiennent, rejetez les autres avec un motif."
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-4 py-3">
        <p className="flex items-start gap-2 text-[13.5px]">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-leaf"
            aria-hidden
          />
          Première campagne en mode observation : aucune recommandation ne part
          au producteur. Vos décisions servent à régler les seuils des règles.
        </p>
        {stats ? (
          <p className="tabular text-[13px] font-semibold">
            30 jours : {stats.created_30d} alertes, {stats.validated_30d}{" "}
            validées, {stats.rejected_30d} rejetées
          </p>
        ) : null}
      </div>

      {sp.fait ? (
        <p className="mt-3 rounded-xl bg-success-bg px-4 py-2.5 text-[13.5px] text-success">
          {{
            validee: "Alerte validée, rien n'est envoyé.",
            rejetee: "Alerte rejetée.",
            envoyee: "Alerte validée et conseil envoyé.",
            visite:
              "Visite demandée à l'agent : le conseil partira après sa visite.",
            resultat: "Résultat noté.",
          }[sp.fait] ?? "Enregistré."}
        </p>
      ) : null}
      {sp.erreur ? (
        <p className="mt-3 rounded-xl bg-danger-bg px-4 py-2.5 text-[13.5px] text-danger">
          {sp.erreur === "motif"
            ? "Choisissez le motif du rejet : il sert à régler la règle."
            : sp.erreur === "409"
              ? "Cette alerte a déjà été tranchée par un collègue."
              : sp.erreur === "agent"
                ? "Choisissez l'agent qui fera la visite."
                : sp.erreur === "envoi"
                  ? "Envoi refusé : déjà fait, cycle terminé ou alerte rejetée."
                  : "La décision n'a pas pu être enregistrée : réessayez."}
        </p>
      ) : null}

      <nav aria-label="Statut des alertes" className="mt-4 flex gap-1.5">
        {STATUSES.map(([key, label]) => (
          <Link
            key={key}
            href={`/agronome/satellite?statut=${key}`}
            aria-current={status === key ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold",
              status === key
                ? "bg-forest text-white"
                : "bg-canvas text-muted hover:text-ink",
            )}
          >
            {label}
            {key === "pending" && stats ? ` · ${stats.pending}` : ""}
          </Link>
        ))}
      </nav>

      {!data ? (
        <Card className="mt-4 p-6 text-[14px] text-muted">
          Les alertes sont indisponibles pour le moment. Rechargez la page dans
          un instant.
        </Card>
      ) : signals.length === 0 ? (
        <Card className="mt-4 p-6 text-[14px] text-muted">
          {status === "pending"
            ? "Aucune alerte à valider. Le moteur tourne chaque matin après le passage du satellite."
            : "Aucune alerte dans cette liste."}
        </Card>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.5fr)]">
          <ul className="space-y-2" aria-label="Alertes">
            {signals.map((s) => {
              const sev = SEVERITY[s.severity] ?? {
                label: s.severity,
                tone: "bg-surface",
              };
              const active = selected?.id === s.id;
              return (
                <li key={s.id}>
                  <Link
                    href={base({ id: s.id })}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "block rounded-2xl border bg-canvas px-4 py-3 hover:border-line-strong",
                      active ? "border-gold ring-1 ring-gold" : "border-line",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-[11.5px] font-semibold",
                          sev.tone,
                        )}
                      >
                        {s.rule_code} · {s.rule_name}
                      </span>
                      <span className="text-[11.5px] text-muted">
                        {shortDate(s.observed_on)}
                      </span>
                    </span>
                    <span className="mt-1.5 block truncate text-[14px] font-semibold">
                      {parcelLine(s)}
                    </span>
                    <span className="block truncate text-[12.5px] text-muted">
                      {s.organization?.name
                        ? `${String(s.organization.name)} · `
                        : ""}
                      {CONFIDENCE[s.confidence]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {selected ? (
            <Detail
              s={selected}
              reasons={reasons}
              canReview={data.can_review}
              tomorrow={tomorrow}
            />
          ) : null}
        </div>
      )}
    </AppShell>
  );
}

function Detail({
  s,
  reasons,
  canReview,
  tomorrow,
}: {
  s: Signal;
  reasons: { code: string; label: string }[];
  canReview: boolean;
  tomorrow: string;
}) {
  const sev = SEVERITY[s.severity] ?? { label: s.severity, tone: "bg-surface" };
  const orgId = s.organization?.id ? String(s.organization.id) : null;
  return (
    <Card className="rounded-[26px] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] text-muted">
            {[
              s.parcel.agroid,
              s.organization?.name ? String(s.organization.name) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <h2 className="truncate text-[22px] font-bold">
            {s.parcel.local_name || "Parcelle"}
          </h2>
          <p className="text-[13px] text-muted">
            {s.crop}
            {s.days_since_sowing !== null
              ? ` · jour ${s.days_since_sowing}`
              : ""}{" "}
            · image du {shortDate(s.observed_on)} ·{" "}
            {Math.round(s.observation.valid_pixel_pct)} % de pixels valides
          </p>
        </div>
        {orgId ? (
          // La fiche s'ouvre dans l'espace de la coopérative (accès d'agronome référent).
          <form action="/api/session/workspace" method="post">
            <input type="hidden" name="workspace" value={`org:${orgId}`} />
            <input
              type="hidden"
              name="next"
              value={`/parcelles/${s.parcel.id}`}
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-3.5 text-[13px] font-semibold hover:bg-surface"
            >
              <ExternalLink className="size-4" aria-hidden />
              Fiche AgroID
            </button>
          </form>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-[12px]">
        <span
          className={cn("rounded-full px-2.5 py-1 font-semibold", sev.tone)}
        >
          {sev.label}
        </span>
        <span className="rounded-full bg-surface px-2.5 py-1 font-semibold">
          {CONFIDENCE[s.confidence]}
        </span>
        <span className="tabular rounded-full bg-surface px-2.5 py-1 font-mono">
          NDVI {formatIndex(s.observation.ndvi_mean)} · NDMI{" "}
          {formatIndex(s.observation.ndmi_mean)}
        </span>
      </div>

      <h3 className="mt-5 text-[14px] font-semibold">
        Ce que disent les données
      </h3>
      <ul className="mt-2 space-y-2">
        <li className="flex items-start gap-2.5 rounded-xl bg-danger-bg px-3 py-2.5 text-[13px]">
          <TrendingDown
            className="mt-0.5 size-4 shrink-0 text-danger"
            aria-hidden
          />
          Règle {s.rule_code} : {s.finding}
        </li>
        {s.context.map((line) => (
          <li
            key={line}
            className="flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2.5 text-[13px]"
          >
            {/météo|pluie/i.test(line) ? (
              <CloudSun
                className="mt-0.5 size-4 shrink-0 text-forest"
                aria-hidden
              />
            ) : /voisin/i.test(line) ? (
              <Sprout
                className="mt-0.5 size-4 shrink-0 text-forest"
                aria-hidden
              />
            ) : (
              <Layers
                className="mt-0.5 size-4 shrink-0 text-forest"
                aria-hidden
              />
            )}
            {line}
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2.5 text-[13px]">
        <span className="font-semibold">Action proposée : </span>
        {s.action} <span className="text-muted">({s.recipients})</span>
      </p>

      {canReview && s.review_status !== "rejected" && needsSending(s) ? (
        <SendForm s={s} tomorrow={tomorrow} />
      ) : null}
      {s.delivery ? <DeliveryState s={s} canReview={canReview} /> : null}
      {s.review_status === "pending" && canReview ? (
        <RejectForm s={s} reasons={reasons} />
      ) : null}
      {s.review_status === "pending" && !canReview ? (
        <p className="mt-5 text-[13px] text-muted">
          La validation est réservée aux agronomes PEST AI.
        </p>
      ) : null}
      {s.review_status !== "pending" ? (
        <p className="mt-4 rounded-xl bg-surface px-3 py-2.5 text-[13px]">
          {s.review_status === "validated" ? "Validée" : "Rejetée"}
          {s.reviewed_by ? ` par ${s.reviewed_by}` : ""}
          {s.reviewed_at ? ` le ${shortDate(s.reviewed_at)}` : ""}
          {s.reject_reason
            ? ` · motif : ${reasons.find((r) => r.code === s.reject_reason)?.label ?? s.reject_reason}`
            : ""}
          {s.review_note ? ` · ${s.review_note}` : ""}
        </p>
      ) : null}
    </Card>
  );
}

/** Reste-t-il quelque chose à envoyer (producteur ou visite) ? */
function needsSending(s: Signal) {
  return !s.delivery || !s.delivery.producer_sent_at || !s.delivery.visit_on;
}

function SendForm({ s, tomorrow }: { s: Signal; tomorrow: string }) {
  const d = s.delivery;
  const producerDone = Boolean(d?.producer_sent_at);
  const visitDone = Boolean(d?.visit_on);
  const a = s.audience;
  const reach = a
    ? a.producers === 0
      ? "aucun exploitant enregistré sur la parcelle"
      : `${a.producers} exploitant${a.producers > 1 ? "s" : ""} : ${a.with_app} avec l'app, ${a.sms_only} par SMS`
    : "";
  return (
    <form
      action={sendSignal}
      className="mt-5 rounded-2xl border border-gold bg-gold-soft/40 p-4"
    >
      <input type="hidden" name="id" value={s.id} />
      {d ? (
        <p className="text-[14px] font-semibold">Compléter l&apos;envoi</p>
      ) : (
        <>
          <label htmlFor="text" className="text-[14px] font-semibold">
            Conseil au producteur (modifiable)
          </label>
          <textarea
            id="text"
            name="text"
            rows={3}
            maxLength={600}
            defaultValue={s.recommendation || s.action}
            className="mt-2 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-[13.5px]"
          />
        </>
      )}
      <fieldset className="mt-3 space-y-2 text-[13px]">
        <legend className="sr-only">Envoyer à</legend>
        {!producerDone ? (
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="to_producer"
              defaultChecked
              className="mt-0.5"
            />
            <span>
              <span className="font-semibold">Producteur</span> : app et «
              Conseils du jour », SMS s&apos;il n&apos;a pas l&apos;app
              {reach ? <span className="block text-muted">{reach}</span> : null}
              {a && a.with_app + a.sms_only === 0 ? (
                <span className="block text-warning">
                  Personne ne recevra ce conseil directement : demandez aussi la
                  visite de l&apos;agent.
                </span>
              ) : null}
            </span>
          </label>
        ) : null}
        {!visitDone ? (
          s.agents.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" name="with_visit" defaultChecked={!d} />
                <span className="font-semibold">Visite de l&apos;agent</span>
              </label>
              <select
                name="agent"
                aria-label="Agent"
                defaultValue={s.default_agent ?? s.agents[0]?.id}
                className="h-9 rounded-lg border border-line bg-canvas px-2"
              >
                {s.agents.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                name="visit_on"
                aria-label="Date de la visite"
                defaultValue={tomorrow}
                min={tomorrow.slice(0, 10)}
                className="h-9 rounded-lg border border-line bg-canvas px-2"
              />
            </div>
          ) : (
            <p className="text-muted">
              Aucun agent terrain actif dans cette coopérative.
            </p>
          )
        ) : null}
      </fieldset>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="submit"
          name="mode"
          value="send"
          className="inline-flex h-10 items-center rounded-full bg-forest px-5 text-[14px] font-bold text-white hover:bg-brand-700"
        >
          {s.review_status === "pending" ? "Valider et envoyer" : "Envoyer"}
        </button>
        {!visitDone && !producerDone && s.agents.length ? (
          <button
            type="submit"
            name="mode"
            value="visit"
            className="inline-flex h-10 items-center rounded-full border border-line-strong bg-canvas px-5 text-[14px] font-semibold hover:bg-surface"
          >
            Demander une visite d&apos;abord
          </button>
        ) : null}
      </div>
    </form>
  );
}

function DeliveryState({ s, canReview }: { s: Signal; canReview: boolean }) {
  const d = s.delivery;
  if (!d) return null;
  return (
    <div className="mt-4 rounded-2xl border border-line p-4 text-[13px]">
      <p className="font-semibold">Ce qui a été fait</p>
      <ul className="mt-2 space-y-1">
        <li>
          Conseil : « {d.text} »
          {d.producer_sent_at
            ? ` · envoyé le ${shortDate(d.producer_sent_at)} (${d.app_recipients} dans l'app, ${d.sms_queued} par SMS)`
            : " · pas encore envoyé au producteur"}
        </li>
        {d.visit_on ? (
          <li>
            Visite de {d.agent} le {shortDate(d.visit_on)} ·{" "}
            {d.visit_status?.toLowerCase()}
          </li>
        ) : null}
        {d.outcome ? (
          <li className="font-semibold">
            Résultat :{" "}
            {d.outcome === "confirmed"
              ? "confirmée sur le terrain"
              : "fausse alerte"}
            {d.outcome_note ? ` · ${d.outcome_note}` : ""}
          </li>
        ) : null}
      </ul>
      {!d.outcome && canReview ? (
        <form
          action={recordOutcome}
          className="mt-3 flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="id" value={s.id} />
          <input
            name="note"
            maxLength={500}
            placeholder="Ce qui a été vu sur le terrain (facultatif)"
            aria-label="Ce qui a été vu sur le terrain"
            className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3"
          />
          <button
            type="submit"
            name="outcome"
            value="confirmed"
            className="inline-flex h-9 items-center rounded-full bg-forest px-4 font-semibold text-white"
          >
            Confirmée
          </button>
          <button
            type="submit"
            name="outcome"
            value="false_alarm"
            className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 font-semibold"
          >
            Fausse alerte
          </button>
        </form>
      ) : null}
    </div>
  );
}

function RejectForm({
  s,
  reasons,
}: {
  s: Signal;
  reasons: { code: string; label: string }[];
}) {
  return (
    <form
      action={reviewSignal}
      className="mt-4 rounded-2xl border border-line p-4"
    >
      <input type="hidden" name="id" value={s.id} />
      <p className="text-[13px] font-semibold">
        Rejeter, avec le motif (sert à régler la règle)
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {reasons.map((r) => (
          <label
            key={r.code}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-[12.5px] has-[:checked]:border-danger has-[:checked]:text-danger"
          >
            <input
              type="radio"
              name="reject_reason"
              value={r.code}
              className="sr-only"
            />
            {r.label}
          </label>
        ))}
      </div>
      <input
        name="note"
        maxLength={500}
        placeholder="Précision (facultatif)"
        aria-label="Précision sur la décision"
        className="mt-2 h-9 w-full rounded-xl border border-line bg-canvas px-3 text-[13px]"
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="submit"
          name="decision"
          value="rejected"
          className="inline-flex h-9 items-center rounded-full border border-danger px-4 text-[13px] font-semibold text-danger hover:bg-danger-bg"
        >
          Rejeter l&apos;alerte
        </button>
        <button
          type="submit"
          name="decision"
          value="validated"
          className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[13px] font-semibold hover:bg-surface"
        >
          Valider sans rien envoyer
        </button>
      </div>
    </form>
  );
}
