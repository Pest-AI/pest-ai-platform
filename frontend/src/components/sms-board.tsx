import Link from "next/link";

import { StatusPill } from "@/components/list-toolbar";
import { Card } from "@/components/ui/card";
import type { components } from "@/lib/api/schema";
import { formatPhone } from "@/lib/phone";

type Sms = components["schemas"]["SmsMessage"];
type Summary = components["schemas"]["SmsSummary"];

const TONES: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  sent: "success",
  recorded: "neutral",
  queued: "warning",
  failed: "danger",
  cancelled: "neutral",
};

export const SMS_FILTERS: [string, string][] = [
  ["", "Tous"],
  ["sent", "Envoyés"],
  ["recorded", "Enregistrés"],
  ["queued", "En attente"],
  ["failed", "En échec"],
  ["cancelled", "Annulés"],
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const fcfa = (v: string | number) =>
  `${Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} FCFA`;

/** En-tête : envoi branché ou non, chiffres du mois, solde Orange (console seulement). */
export function SmsSummaryCards({ summary }: { summary: Summary }) {
  const month = new Date(`${summary.month}T12:00:00`).toLocaleDateString(
    "fr-FR",
    { month: "long", year: "numeric" },
  );
  const tiles: [string, string | number][] = [
    ["Envoyés", summary.sent],
    ["Enregistrés sans envoi", summary.recorded],
    ["En échec", summary.failed],
    ["Coût", fcfa(summary.cost_fcfa)],
    ["Producteurs qui acceptent les SMS", summary.producers_with_consent],
  ];
  return (
    <div className="mt-5 space-y-3">
      {summary.configured ? null : (
        <Card className="border-gold/40 bg-warning-bg px-5 py-4 text-[14px] text-[#6b4700]">
          <p className="font-semibold">Envoi des SMS pas encore branché</p>
          <p className="mt-1">
            Les SMS sont préparés et enregistrés ici, mais rien ne part tant que
            les clés de l&apos;API SMS d&apos;Orange ne sont pas saisies dans
            Render. Vous pouvez déjà vérifier les textes.
          </p>
        </Card>
      )}
      <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line p-0 sm:grid-cols-5">
        {tiles.map(([label, value]) => (
          <div key={label} className="bg-canvas px-4 py-3">
            <p className="text-[12.5px] text-muted">{label}</p>
            <p className="tabular mt-0.5 text-[20px] font-semibold">{value}</p>
          </div>
        ))}
      </Card>
      <p className="text-[13px] text-muted">
        Chiffres de {month}. Au plus {summary.weekly_limit} SMS d&apos;alerte ou
        de conseil par producteur et par semaine, {summary.daily_limit} par jour
        pour toute la plateforme, rien entre 21 h et 6 h.
        {summary.balance?.length
          ? ` Solde Orange : ${summary.balance
              .map((b) => `${b.available ?? "?"} SMS${b.expires ? ` (jusqu'au ${new Date(b.expires).toLocaleDateString("fr-FR")})` : ""}`)
              .join(", ")}.`
          : ""}
      </p>
    </div>
  );
}

/** Onglets de filtre par état (liens). */
export function SmsFilters({ base, active }: { base: string; active: string }) {
  return (
    <div className="mt-5 flex flex-wrap gap-2" role="tablist">
      {SMS_FILTERS.map(([value, label]) => (
        <Link
          key={value || "all"}
          href={value ? `${base}?etat=${value}` : base}
          role="tab"
          aria-selected={active === value}
          className={`rounded-full px-4 py-1.5 text-[14px] font-semibold ${active === value ? "bg-forest text-white" : "bg-surface text-muted hover:text-ink"}`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

/** Liste des SMS : le texte exact envoyé, à qui, quand, et son état. */
export function SmsList({
  rows,
  showOrganization = false,
  producerHref,
  action,
  filtered = false,
}: {
  rows: Sms[];
  filtered?: boolean;
  showOrganization?: boolean;
  producerHref?: (id: string) => string;
  action?: (sms: Sms) => React.ReactNode;
}) {
  if (!rows.length) {
    return (
      <Card className="mt-5 px-6 py-12 text-center text-[14px] text-muted">
        {filtered
          ? "Aucun SMS dans cette catégorie."
          : "Aucun SMS pour l'instant. Ils apparaissent ici dès qu'un producteur qui accepte les SMS est enrôlé, reçoit une alerte ou le conseil de la semaine."}
      </Card>
    );
  }
  return (
    <Card className="mt-5 divide-y divide-line">
      {rows.map((s) => (
        <div key={s.id} className="px-5 py-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">
                {producerHref ? (
                  <Link href={producerHref(s.producer.id)} className="hover:underline">
                    {s.producer.name}
                  </Link>
                ) : (
                  s.producer.name
                )}
                <span className="font-normal text-muted">
                  {" "}
                  · {s.kind_label}
                  {showOrganization && s.organization_name ? ` · ${s.organization_name}` : ""}
                </span>
              </p>
              <p className="tabular text-[13px] text-muted">
                {formatPhone(s.phone)} · {when(s.sent_at ?? s.created_at)}
                {s.language === "wo" ? " · wolof" : ""}
              </p>
            </div>
            <StatusPill tone={TONES[s.status] ?? "neutral"}>{s.status_label}</StatusPill>
          </div>
          <p className="mt-2 rounded-lg bg-surface px-3 py-2 font-mono text-[13.5px] leading-relaxed">
            {s.text}
          </p>
          {s.status === "cancelled" && s.cancel_reason_label ? (
            <p className="mt-1.5 text-[13px] text-muted">{s.cancel_reason_label}.</p>
          ) : null}
          {s.status === "failed" ? (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[13px] text-danger">
              <span>
                {s.error || "Erreur d'envoi"} ({s.attempts} essai{s.attempts > 1 ? "s" : ""})
              </span>
              {action ? action(s) : null}
            </div>
          ) : null}
        </div>
      ))}
    </Card>
  );
}
