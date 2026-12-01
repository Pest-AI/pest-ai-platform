"use client";

import { Bot, CircleCheck, CircleX } from "lucide-react";
import { useActionState, useState } from "react";

import { cn } from "@/lib/utils";

import { type FormState, decideDiagnostic } from "../actions";

export type Option = {
  issue: {
    id: string;
    name_fr: string;
    scientific_name: string;
    issue_type_label: string;
  };
  proposed_rank: number | null;
  protocols: {
    id: string;
    severity_label: string;
    urgency_label: string;
    intervention_delay: string;
    zone_name: string | null;
  }[];
};

export type ProductOption = {
  id: string;
  name: string;
  active_ingredients: string;
  dose: string;
  pre_harvest_days: number | null;
  issues: string[];
};

const INITIAL: FormState = { status: "idle" };

/** Décision de l'agronome : un problème validé et sa conduite à tenir, ou un rejet motivé. */
export function DecisionForm({
  id,
  options,
  products = [],
}: {
  id: string;
  options: Option[];
  products?: ProductOption[];
}) {
  const [state, action, pending] = useActionState(decideDiagnostic, INITIAL);
  const [mode, setMode] = useState<"validate" | "reject">("validate");
  const [issue, setIssue] = useState(
    options.find((o) => o.proposed_rank === 1)?.issue.id ?? "",
  );
  const chosen = options.find((o) => o.issue.id === issue);
  const usable = products.filter((p) => p.issues.includes(issue));

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="decision" value={mode} />
      <div
        role="radiogroup"
        aria-label="Décision"
        className="grid grid-cols-2 gap-2 rounded-xl bg-surface p-1"
      >
        {(
          [
            ["validate", "Retenir un problème", CircleCheck],
            ["reject", "Non concluant", CircleX],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              "inline-flex h-10 items-center justify-center gap-2 rounded-lg text-[14px] font-bold transition-colors",
              mode === value
                ? "bg-canvas text-ink shadow-card"
                : "text-muted hover:text-ink",
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>

      {mode === "validate" ? (
        <>
          <fieldset>
            <legend className="text-[14px] font-bold">Problème retenu</legend>
            {options.length ? (
              <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {options.map((o) => (
                  <label
                    key={o.issue.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors",
                      issue === o.issue.id
                        ? "border-forest bg-brand-50"
                        : "border-line hover:border-line-strong",
                    )}
                  >
                    <input
                      type="radio"
                      name="issue"
                      value={o.issue.id}
                      checked={issue === o.issue.id}
                      onChange={() => setIssue(o.issue.id)}
                      className="accent-forest"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">
                        {o.issue.name_fr}
                      </span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {o.issue.scientific_name ? (
                          <i>{o.issue.scientific_name}</i>
                        ) : null}
                        {o.issue.scientific_name ? " · " : null}
                        {o.issue.issue_type_label}
                      </span>
                    </span>
                    {o.proposed_rank ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-deep px-2 py-0.5 text-[11.5px] font-bold text-gold">
                        <Bot className="size-3.5" aria-hidden /> IA n°
                        {o.proposed_rank}
                      </span>
                    ) : null}
                  </label>
                ))}
              </div>
            ) : (
              <p className="mt-2 rounded-xl bg-warning-bg px-3 py-2.5 text-[13.5px] text-[#8a5a00]">
                Aucun problème validé pour cette culture. Validez d&apos;abord
                les fiches utiles dans la base de connaissances.
              </p>
            )}
          </fieldset>

          {chosen ? (
            <fieldset>
              <legend className="text-[14px] font-bold">
                Conduite à tenir
              </legend>
              {chosen.protocols.length ? (
                <div className="mt-2 space-y-1.5">
                  {chosen.protocols.map((p, i) => (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 hover:border-line-strong has-[:checked]:border-forest has-[:checked]:bg-brand-50"
                    >
                      <input
                        type="radio"
                        name="protocol"
                        value={p.id}
                        defaultChecked={i === 0}
                        className="mt-1 accent-forest"
                      />
                      <span className="text-[13.5px]">
                        <span className="font-semibold">
                          Gravité {p.severity_label.toLowerCase()}
                        </span>{" "}
                        · {p.urgency_label}
                        {p.intervention_delay
                          ? ` · ${p.intervention_delay}`
                          : ""}
                        <span className="block text-[12.5px] text-muted">
                          {p.zone_name ?? "Toutes zones"}
                        </span>
                      </span>
                    </label>
                  ))}
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] text-muted">
                    <input
                      type="radio"
                      name="protocol"
                      value=""
                      className="accent-forest"
                    />{" "}
                    Sans conduite à tenir
                  </label>
                </div>
              ) : (
                <p className="mt-2 text-[13.5px] text-muted">
                  Aucune conduite à tenir validée : votre message au producteur
                  sera la seule consigne.
                </p>
              )}
            </fieldset>
          ) : null}
          {chosen ? (
            <fieldset>
              <legend className="text-[14px] font-bold">
                Produits homologués (facultatif)
              </legend>
              {usable.length ? (
                <div className="mt-2 space-y-1.5">
                  {usable.map((p) => (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 hover:border-line-strong has-[:checked]:border-forest has-[:checked]:bg-brand-50"
                    >
                      <input
                        type="checkbox"
                        name="products"
                        value={p.id}
                        className="mt-1 accent-forest"
                      />
                      <span className="text-[13.5px]">
                        <span className="font-semibold">{p.name}</span> ·{" "}
                        {p.active_ingredients}
                        <span className="block text-[12.5px] text-muted">
                          Dose {p.dose}
                          {p.pre_harvest_days !== null
                            ? ` · ${p.pre_harvest_days} j avant récolte`
                            : ""}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[13.5px] text-muted">
                  {products.length
                    ? "Aucun produit du catalogue n'est homologué pour ce problème sur cette culture."
                    : "Catalogue des produits homologués encore vide : aucun produit ne peut être recommandé."}
                </p>
              )}
            </fieldset>
          ) : null}
        </>
      ) : null}

      <label className="block">
        <span className="text-[14px] font-bold">
          {mode === "reject"
            ? "Message au demandeur (obligatoire)"
            : "Message au producteur"}
        </span>
        <span className="block text-[12.5px] text-muted">
          {mode === "reject"
            ? "Pourquoi, et quoi faire : reprendre une photo de plus près, revenir plus tard…"
            : "Phrases courtes, gestes concrets. Il sera lu sur le terrain."}
        </span>
        <textarea
          name="advice"
          rows={4}
          required={mode === "reject"}
          maxLength={4000}
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none"
        />
      </label>
      <label className="block">
        <span className="text-[14px] font-bold">Remarque interne</span>
        <span className="block text-[12.5px] text-muted">
          Pour l&apos;équipe PEST AI et l&apos;amélioration du modèle ; jamais
          montrée au demandeur.
        </span>
        <textarea
          name="note"
          rows={2}
          maxLength={4000}
          className="mt-2 w-full rounded-xl border border-line bg-surface px-3 py-2 text-[14px] focus:border-leaf focus:outline-none"
        />
      </label>

      {state.status === "error" ? (
        <p
          role="alert"
          className="rounded-xl bg-danger-bg px-3 py-2.5 text-[13.5px] font-semibold text-danger"
        >
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || (mode === "validate" && !issue)}
        className={cn(
          "inline-flex h-11 w-full items-center justify-center rounded-xl px-5 text-[15px] font-bold transition-colors disabled:opacity-50",
          mode === "reject"
            ? "bg-danger text-white hover:opacity-90"
            : "bg-deep text-white hover:bg-forest",
        )}
      >
        {pending
          ? "Envoi…"
          : mode === "reject"
            ? "Clore la demande"
            : "Valider et envoyer la réponse"}
      </button>
    </form>
  );
}
