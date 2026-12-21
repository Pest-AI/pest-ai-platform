"use client";

import { CircleCheck, FileSpreadsheet, TriangleAlert, Upload } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useMemo, useRef, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SECTORS, sectorLabel, shortName } from "@/lib/prospects";
import { cn } from "@/lib/utils";

import { type ImportState, importRegistry } from "../actions";

const STATUS = {
  new: { label: "Nouvelle", className: "bg-brand-50 text-forest" },
  known: { label: "Déjà au répertoire", className: "bg-subtle text-muted" },
  duplicate: { label: "Doublon du fichier", className: "bg-warning-bg text-[#8a5a00]" },
  ignored: { label: "Ignorée", className: "bg-danger-bg text-danger" },
} as const;

/** Dépôt du fichier, aperçu ligne par ligne, puis création des fiches. */
export function ImportFlow() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importRegistry, { status: "idle" });
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("DRDR Saint-Louis");
  const [onlyRemarks, setOnlyRemarks] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const report = state.report;

  function submit(confirm: boolean) {
    if (!file) return;
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("source", source);
    form.append("confirm", confirm ? "true" : "false");
    return form;
  }

  const lines = useMemo(
    () => (report?.lines ?? []).filter((l) => !onlyRemarks || l.remarks.length > 0 || l.status !== "new"),
    [report, onlyRemarks],
  );

  if (state.status === "done" && report) {
    return (
      <Card className="mx-auto max-w-xl rounded-3xl px-6 py-12 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-50 text-forest">
          <CircleCheck className="size-7" aria-hidden />
        </span>
        <h2 className="mt-5 font-display text-[22px] font-bold">
          {report.created} coopérative{report.created > 1 ? "s" : ""} ajoutée{report.created > 1 ? "s" : ""}
        </h2>
        <p className="mt-2 text-[14px] text-muted">
          Elles sont à l&apos;étape « À contacter ».
          {report.known ? ` ${report.known} étaient déjà au répertoire et n'ont pas été modifiées.` : ""}
        </p>
        <Button asChild variant="gold" className="mt-6">
          <Link href="/admin/repertoire">Voir le répertoire</Link>
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <Card className="rounded-2xl p-5">
        <form
          action={() => {
            const form = submit(false);
            if (form) action(form);
          }}
          className="grid gap-4 md:grid-cols-[minmax(0,1fr)_280px_auto] md:items-end"
        >
          <div>
            <span className="text-[13px] font-semibold">Fichier Excel</span>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className={cn(
                "mt-1 flex h-11 w-full items-center gap-2.5 rounded-xl border border-dashed px-3 text-left text-[14px] transition-colors",
                file ? "border-forest bg-brand-50 text-forest" : "border-line-strong text-muted hover:border-forest/50",
              )}
            >
              <FileSpreadsheet className="size-5 shrink-0" aria-hidden />
              <span className="truncate">{file ? file.name : "Choisir le classeur (.xlsx)"}</span>
            </button>
            <input
              ref={input}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              onChange={(e) => setFile(e.currentTarget.files?.[0] ?? null)}
            />
          </div>
          <label className="block">
            <span className="text-[13px] font-semibold">D&apos;où vient le fichier</span>
            <input
              value={source}
              onChange={(e) => setSource(e.currentTarget.value)}
              maxLength={100}
              required
              className="mt-1 h-11 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] focus:border-brand-600 focus:outline-none"
            />
          </label>
          <Button type="submit" size="lg" disabled={!file || !source.trim() || pending}>
            <Upload aria-hidden />
            {pending && !report ? "Lecture…" : "Voir l'aperçu"}
          </Button>
        </form>
        <p className="mt-3 text-[12px] text-muted">
          Le registre de la DRDR de Saint-Louis est reconnu tel quel, même sans ligne de titres. Le fichier
          n&apos;est pas conservé : seules les fiches créées restent, avec leur source.
        </p>
        {state.status === "error" ? (
          <Alert tone="danger" className="mt-3">
            {state.message}
          </Alert>
        ) : null}
      </Card>

      {report && state.status === "preview" ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Nouvelles fiches" value={report.new} tone="brand" />
            <Tile label="Déjà au répertoire" value={report.known} />
            <Tile label="Doublons dans le fichier" value={report.duplicates} />
            <Tile label="Lignes ignorées" value={report.ignored} />
          </div>

          <Card className="rounded-2xl p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="font-display text-[16px] font-bold">Filières des nouvelles fiches</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {report.by_sector
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <li key={s.key} className="rounded-full bg-surface px-3 py-1 text-[13px]">
                        {sectorLabel(s.key)} <strong className="tabular font-mono">{s.count}</strong>
                      </li>
                    ))}
                </ul>
                <p className="mt-2 text-[12px] text-muted">
                  Toutes les filières sont importées ; le répertoire affiche d&apos;abord {SECTORS.slice(0, 4).map((s) => s.label.toLowerCase()).join(", ")}.
                </p>
              </div>
              <Button
                type="button"
                variant="gold"
                size="lg"
                disabled={pending || report.new === 0}
                onClick={() => {
                  const form = submit(true);
                  if (form) startTransition(() => action(form));
                }}
              >
                {pending ? "Création…" : `Créer ${report.new} fiche${report.new > 1 ? "s" : ""}`}
              </Button>
            </div>
          </Card>

          <Card className="overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 className="font-display text-[15px] font-bold">Lignes du fichier</h2>
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" checked={onlyRemarks} onChange={(e) => setOnlyRemarks(e.currentTarget.checked)} className="size-4 accent-[#184429]" />
                Seulement les lignes à vérifier
              </label>
            </div>
            <ul className="max-h-[560px] overflow-y-auto">
              {lines.map((l) => {
                const status = STATUS[l.status];
                return (
                  <li key={l.line} className="grid gap-2 border-b border-line px-5 py-3 last:border-0 md:grid-cols-[48px_minmax(0,1.6fr)_minmax(0,1fr)_150px] md:items-start md:gap-4">
                    <span className="tabular font-mono text-[12px] text-muted">L{l.line}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold" title={l.name}>
                        {l.name ? shortName(l.name) : "Sans nom"}
                      </span>
                      <span className="block text-[12px] text-muted">
                        {sectorLabel(l.sector)} · {[l.commune_name, l.department_name].filter(Boolean).join(", ") || "Localité non indiquée"}
                      </span>
                    </span>
                    <span className="min-w-0 text-[12px]">
                      {l.remarks.length ? (
                        <ul className="space-y-0.5 text-[#8a5a00]">
                          {l.remarks.map((r) => (
                            <li key={r} className="flex gap-1.5">
                              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                              {r}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-success">Complète</span>
                      )}
                    </span>
                    <span>
                      <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold", status.className)}>
                        {status.label}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone?: "brand" }) {
  return (
    <div className={cn("rounded-2xl p-4 shadow-card", tone === "brand" ? "bg-forest text-white" : "bg-canvas")}>
      <p className={cn("text-[13px] font-bold", tone === "brand" ? "text-white/80" : "text-muted")}>{label}</p>
      <p className="tabular mt-1.5 font-mono text-[28px] leading-none font-semibold">{value}</p>
    </div>
  );
}
