"use client";

/**
 * Lot Ressources : éditeur par blocs d'un article ou d'une actualité. Le contenu est
 * structuré (titre, résumé, chapô, sections avec intertitre, paragraphes et points clés,
 * sources) pour que le site garde sa mise en page. L'onglet Aperçu montre le rendu du site.
 */
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Eye,
  ImageUp,
  PenLine,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { SitePreview } from "@/components/site-preview";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  COVER_CHOICES,
  DEFAULT_AUTHOR,
  type ResourceDetail,
  type ResourceKind,
  categoriesFor,
  coverSrc,
  kindInfo,
  publicUrl,
  statusInfo,
} from "@/lib/site-resources";
import { cn } from "@/lib/utils";

import { deleteDraft, removeCover, saveResource, uploadCover } from "./actions";

type Section = { key: string; heading: string; paragraphs: string[]; keyPoints: string[] };
type Source = { key: string; label: string; url: string };
type Draft = {
  title: string;
  slug: string;
  category: string;
  author: string;
  excerpt: string;
  intro: string;
  coverChoice: string;
  coverAlt: string;
  relatedSlug: string;
  sections: Section[];
  sources: Source[];
};

const field =
  "mt-1 w-full rounded-xl border border-line-strong bg-canvas px-3 text-[14px] text-ink focus:border-brand-600 focus:outline-none";
const label = "text-[12px] font-semibold text-muted";
const LIMITS = { title: 200, excerpt: 400, alt: 200, heading: 160, point: 240 };

let counter = 0;
const key = () => `k${++counter}`;
const emptySection = (): Section => ({ key: key(), heading: "", paragraphs: [""], keyPoints: [] });

function fromResource(kind: ResourceKind, r: ResourceDetail | null): Draft {
  if (!r)
    return {
      title: "",
      slug: "",
      category: categoriesFor(kind)[0]!,
      author: DEFAULT_AUTHOR,
      excerpt: "",
      intro: "",
      coverChoice: "aerial-plots",
      coverAlt: "",
      relatedSlug: "",
      sections: [emptySection()],
      sources: [],
    };
  return {
    title: r.title,
    slug: r.slug,
    category: r.category,
    author: r.author,
    excerpt: r.excerpt,
    intro: r.intro,
    coverChoice: r.cover_choice || "aerial-plots",
    coverAlt: r.cover_alt,
    relatedSlug: r.related_slug,
    sections: r.sections.length
      ? r.sections.map((s) => ({
          key: key(),
          heading: s.heading,
          paragraphs: s.paragraphs.length ? s.paragraphs : [""],
          keyPoints: s.keyPoints ?? [],
        }))
      : [emptySection()],
    sources: r.sources.map((s) => ({ key: key(), label: s.label, url: s.url ?? "" })),
  };
}

function toBody(kind: ResourceKind, d: Draft) {
  return {
    kind,
    title: d.title.trim(),
    ...(d.slug.trim() ? { slug: d.slug.trim() } : {}),
    category: d.category,
    author: d.author.trim() || DEFAULT_AUTHOR,
    excerpt: d.excerpt.trim(),
    intro: d.intro.trim(),
    cover_choice: d.coverChoice,
    cover_alt: d.coverAlt.trim(),
    related_slug: kind === "news" ? d.relatedSlug.trim() : "",
    sections: d.sections.map((s) => ({
      heading: s.heading,
      paragraphs: s.paragraphs,
      keyPoints: s.keyPoints,
    })),
    sources: d.sources.map((s) => ({ label: s.label, url: s.url.trim() })),
  };
}

/** Date au format de <input type="datetime-local">, à l'heure du navigateur. */
function toLocalInput(iso: string | null | undefined) {
  const d = iso ? new Date(iso) : new Date(Date.now() + 24 * 3600 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ResourceEditor({
  kind,
  initial,
}: {
  kind: ResourceKind;
  initial: ResourceDetail | null;
}) {
  const router = useRouter();
  const [resource, setResource] = useState<ResourceDetail | null>(initial);
  const [draft, setDraft] = useState<Draft>(() => fromResource(kind, initial));
  const [saved, setSaved] = useState(() => JSON.stringify(toBody(kind, fromResource(kind, initial))));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [when, setWhen] = useState(() => toLocalInput(initial?.published_at));
  const [message, setMessage] = useState<{ tone: "danger" | "success"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const body = useMemo(() => toBody(kind, draft), [kind, draft]);
  const dirty = JSON.stringify(body) !== saved;
  const status = resource?.status ?? "draft";
  const categories = categoriesFor(kind);
  const info = kindInfo(kind);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setSection = (i: number, patch: Partial<Section>) =>
    setDraft((d) => ({ ...d, sections: d.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const moveSection = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const next = [...d.sections];
      const j = i + dir;
      if (j < 0 || j >= next.length) return d;
      [next[i], next[j]] = [next[j]!, next[i]!];
      return { ...d, sections: next };
    });

  function missing(publishing: boolean) {
    if (!draft.title.trim()) return "Donnez un titre.";
    if (!publishing) return null;
    if (!draft.excerpt.trim()) return "Écrivez le résumé : il s'affiche sur les cartes du site.";
    if (!draft.sections.some((s) => s.heading.trim() && s.paragraphs.some((p) => p.trim())))
      return "Ajoutez au moins une section avec un intertitre et un paragraphe.";
    if (!draft.coverAlt.trim())
      return "Décrivez la couverture (texte alternatif) pour les lecteurs d'écran.";
    return null;
  }

  function save(publishedAt: string | null | undefined, done: string) {
    const problem = missing(publishedAt !== null && publishedAt !== undefined);
    if (problem) {
      setMessage({ tone: "danger", text: problem });
      return;
    }
    setMessage(null);
    start(async () => {
      const payload = publishedAt === undefined ? body : { ...body, published_at: publishedAt };
      const result = await saveResource(resource?.id ?? null, payload);
      if (!result.ok) {
        setMessage({ tone: "danger", text: result.message });
        return;
      }
      setResource(result.resource);
      setDraft((d) => ({ ...d, slug: result.resource.slug }));
      setSaved(JSON.stringify({ ...body, slug: result.resource.slug }));
      setMessage({ tone: "success", text: done });
      if (result.created) router.replace(`/admin/ressources/${result.resource.id}`);
    });
  }

  function onCover(file: File | undefined) {
    if (!file || !resource) return;
    const form = new FormData();
    form.append("file", file);
    setMessage(null);
    start(async () => {
      const result = await uploadCover(resource.id, form);
      if (!result.ok) setMessage({ tone: "danger", text: result.message });
      else {
        setResource(result.resource);
        setMessage({ tone: "success", text: "Couverture importée." });
      }
      if (fileRef.current) fileRef.current.value = "";
    });
  }

  const cover = resource?.has_cover_image
    ? `/admin/ressources/${resource.id}/couverture?v=${resource.cover_version}`
    : coverSrc(draft.coverChoice);

  const preview = {
    kind,
    title: draft.title,
    category: draft.category,
    author: draft.author || DEFAULT_AUTHOR,
    excerpt: draft.excerpt,
    intro: draft.intro,
    coverSrc: cover,
    coverAlt: draft.coverAlt,
    sections: draft.sections,
    sources: draft.sources.map((s) => ({ label: s.label, ...(s.url ? { url: s.url } : {}) })),
    date: resource?.published_at ?? null,
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <div role="tablist" aria-label="Mode" className="mb-4 inline-flex rounded-full bg-surface p-1">
          {(
            [
              ["write", "Rédaction", PenLine],
              ["preview", "Aperçu du site", Eye],
            ] as const
          ).map(([k, text, Icon]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors",
                tab === k ? "bg-forest text-white" : "text-ink hover:bg-subtle",
              )}
            >
              <Icon className="size-4" aria-hidden /> {text}
            </button>
          ))}
        </div>

        {tab === "preview" ? (
          <SitePreview
            resource={preview}
            address={draft.slug ? publicUrl(kind, draft.slug) : "Adresse attribuée au premier enregistrement"}
          />
        ) : (
          <div className="space-y-4">
            <Card className="space-y-4 rounded-2xl p-5">
              <Field label="Titre" count={[draft.title.length, LIMITS.title]}>
                <textarea
                  value={draft.title}
                  maxLength={LIMITS.title}
                  rows={2}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder={kind === "news" ? "Ce qui s'est passé, en une phrase" : "L'idée de l'article, en une phrase"}
                  className={cn(field, "py-2 text-[18px] font-semibold")}
                />
              </Field>
              <Field
                label="Résumé"
                hint="Sous le titre et sur les cartes du site."
                count={[draft.excerpt.length, LIMITS.excerpt]}
              >
                <textarea
                  value={draft.excerpt}
                  maxLength={LIMITS.excerpt}
                  rows={3}
                  onChange={(e) => set("excerpt", e.target.value)}
                  className={cn(field, "py-2")}
                />
              </Field>
              <Field
                label={kind === "news" ? "Contexte" : "Chapô"}
                hint="Premier paragraphe, en grand, avec une lettrine."
              >
                <textarea
                  value={draft.intro}
                  maxLength={6000}
                  rows={4}
                  onChange={(e) => set("intro", e.target.value)}
                  className={cn(field, "py-2")}
                />
              </Field>
            </Card>

            {draft.sections.map((s, i) => (
              <Card key={s.key} className="rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold tracking-wide text-muted">Section {i + 1}</p>
                  <div className="flex items-center gap-1">
                    <IconButton label="Monter la section" disabled={i === 0} onClick={() => moveSection(i, -1)}>
                      <ArrowUp className="size-4" />
                    </IconButton>
                    <IconButton
                      label="Descendre la section"
                      disabled={i === draft.sections.length - 1}
                      onClick={() => moveSection(i, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </IconButton>
                    <IconButton
                      label="Supprimer la section"
                      disabled={draft.sections.length === 1}
                      onClick={() => set("sections", draft.sections.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="size-4" />
                    </IconButton>
                  </div>
                </div>
                <input
                  value={s.heading}
                  maxLength={LIMITS.heading}
                  onChange={(e) => setSection(i, { heading: e.target.value })}
                  placeholder="Intertitre (apparaît aussi dans le sommaire)"
                  aria-label={`Intertitre de la section ${i + 1}`}
                  className={cn(field, "mt-3 h-11 text-[16px] font-semibold")}
                />
                <div className="mt-3 space-y-2">
                  {s.paragraphs.map((p, j) => (
                    <div key={j} className="flex items-start gap-2">
                      <textarea
                        value={p}
                        maxLength={4000}
                        rows={4}
                        onChange={(e) =>
                          setSection(i, { paragraphs: s.paragraphs.map((x, n) => (n === j ? e.target.value : x)) })
                        }
                        placeholder="Paragraphe"
                        aria-label={`Paragraphe ${j + 1} de la section ${i + 1}`}
                        className={cn(field, "mt-0 py-2 leading-relaxed")}
                      />
                      <IconButton
                        label="Retirer le paragraphe"
                        disabled={s.paragraphs.length === 1}
                        onClick={() => setSection(i, { paragraphs: s.paragraphs.filter((_, n) => n !== j) })}
                      >
                        <X className="size-4" />
                      </IconButton>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <SmallButton
                    disabled={s.paragraphs.length >= 20}
                    onClick={() => setSection(i, { paragraphs: [...s.paragraphs, ""] })}
                  >
                    <Plus className="size-3.5" aria-hidden /> Paragraphe
                  </SmallButton>
                  {s.keyPoints.length === 0 ? (
                    <SmallButton onClick={() => setSection(i, { keyPoints: [""] })}>
                      <Plus className="size-3.5" aria-hidden /> Encadré « Points clés »
                    </SmallButton>
                  ) : null}
                </div>
                {s.keyPoints.length > 0 ? (
                  <div className="mt-4 rounded-xl border-l-4 border-gold bg-surface p-4">
                    <p className="text-[12px] font-semibold text-muted">Points clés (6 au plus)</p>
                    <div className="mt-2 space-y-2">
                      {s.keyPoints.map((k, j) => (
                        <div key={j} className="flex items-center gap-2">
                          <input
                            value={k}
                            maxLength={LIMITS.point}
                            onChange={(e) =>
                              setSection(i, { keyPoints: s.keyPoints.map((x, n) => (n === j ? e.target.value : x)) })
                            }
                            aria-label={`Point clé ${j + 1}`}
                            className={cn(field, "mt-0 h-10")}
                          />
                          <IconButton
                            label="Retirer le point clé"
                            onClick={() => setSection(i, { keyPoints: s.keyPoints.filter((_, n) => n !== j) })}
                          >
                            <X className="size-4" />
                          </IconButton>
                        </div>
                      ))}
                    </div>
                    <SmallButton
                      className="mt-2"
                      disabled={s.keyPoints.length >= 6}
                      onClick={() => setSection(i, { keyPoints: [...s.keyPoints, ""] })}
                    >
                      <Plus className="size-3.5" aria-hidden /> Point clé
                    </SmallButton>
                  </div>
                ) : null}
              </Card>
            ))}
            <button
              type="button"
              disabled={draft.sections.length >= 30}
              onClick={() => set("sections", [...draft.sections, emptySection()])}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong py-4 text-[14px] font-semibold text-forest hover:bg-surface disabled:opacity-50"
            >
              <Plus className="size-4" aria-hidden /> Ajouter une section
            </button>

            <Card className="rounded-2xl p-5">
              <p className="text-[15px] font-semibold text-ink">Sources et références</p>
              <p className="text-[13px] text-muted">Liens en https:// seulement. Facultatif.</p>
              <div className="mt-3 space-y-2">
                {draft.sources.map((s, i) => (
                  <div key={s.key} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input
                      value={s.label}
                      maxLength={200}
                      placeholder="Titre de la source"
                      aria-label={`Titre de la source ${i + 1}`}
                      onChange={(e) =>
                        set("sources", draft.sources.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)))
                      }
                      className={cn(field, "mt-0 h-10")}
                    />
                    <input
                      value={s.url}
                      maxLength={500}
                      type="url"
                      placeholder="https://"
                      aria-label={`Lien de la source ${i + 1}`}
                      onChange={(e) =>
                        set("sources", draft.sources.map((x, n) => (n === i ? { ...x, url: e.target.value } : x)))
                      }
                      className={cn(field, "mt-0 h-10")}
                    />
                    <IconButton
                      label="Retirer la source"
                      onClick={() => set("sources", draft.sources.filter((_, n) => n !== i))}
                    >
                      <X className="size-4" />
                    </IconButton>
                  </div>
                ))}
              </div>
              <SmallButton
                className="mt-3"
                disabled={draft.sources.length >= 15}
                onClick={() => set("sources", [...draft.sources, { key: key(), label: "", url: "" }])}
              >
                <Plus className="size-3.5" aria-hidden /> Source
              </SmallButton>
            </Card>
          </div>
        )}
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <Card className="rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-semibold text-ink">Publication</p>
            <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-semibold", statusInfo(status).tone)}>
              {statusInfo(status).label}
            </span>
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {status === "published" && resource?.published_at
              ? `En ligne depuis le ${formatDateTime(resource.published_at)}.`
              : status === "scheduled" && resource?.published_at
                ? `Mise en ligne prévue le ${formatDateTime(resource.published_at)}.`
                : `${info.label} visible seulement dans la console.`}
          </p>
          {dirty ? (
            <p className="mt-2 text-[12px] font-semibold text-gold-deep">Modifications non enregistrées</p>
          ) : null}

          <div className="mt-4 space-y-2">
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              disabled={pending}
              onClick={() =>
                save(undefined, status === "draft" ? "Brouillon enregistré." : "Modifications enregistrées.")
              }
            >
              {status === "draft" ? "Enregistrer le brouillon" : "Enregistrer les modifications"}
            </Button>
            {status !== "published" ? (
              <Button
                type="button"
                className="w-full"
                disabled={pending}
                onClick={() => save(new Date().toISOString(), "Publié sur le site.")}
              >
                Publier maintenant
              </Button>
            ) : null}
          </div>

          {status !== "published" ? (
            <div className="mt-4 border-t border-line pt-4">
              <label className="block">
                <span className={label}>Programmer la mise en ligne</span>
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                  className={cn(field, "h-10")}
                />
              </label>
              <Button
                type="button"
                variant="secondary"
                className="mt-2 w-full"
                disabled={pending || !when}
                onClick={() => {
                  const at = new Date(when);
                  if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
                    setMessage({ tone: "danger", text: "Choisissez une date à venir." });
                    return;
                  }
                  save(at.toISOString(), `Programmé pour le ${formatDateTime(at.toISOString())}.`);
                }}
              >
                <CalendarClock className="size-4" aria-hidden /> Programmer
              </Button>
            </div>
          ) : null}

          {status !== "draft" ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => save(null, "Retiré du site : la ressource redevient un brouillon.")}
              className="mt-3 w-full text-center text-[13px] font-semibold text-danger hover:underline"
            >
              {status === "published" ? "Retirer du site" : "Annuler la programmation"}
            </button>
          ) : null}

          {message ? (
            message.tone === "danger" ? (
              <Alert tone="danger" className="mt-3">
                {message.text}
              </Alert>
            ) : (
              <p role="status" className="mt-3 text-center text-[13px] font-semibold text-success">
                {message.text}
              </p>
            )
          ) : null}
          {status === "published" && resource ? (
            <a
              href={publicUrl(kind, resource.slug)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block truncate text-center text-[13px] font-semibold text-brand-700 hover:underline"
            >
              Voir sur le site
            </a>
          ) : null}
        </Card>

        <Card className="space-y-3 rounded-2xl p-5">
          <p className="text-[15px] font-semibold text-ink">Classement</p>
          <label className="block">
            <span className={label}>Catégorie</span>
            <select
              value={draft.category}
              onChange={(e) => set("category", e.target.value)}
              className={cn(field, "h-10")}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={label}>Auteur affiché</span>
            <input
              value={draft.author}
              maxLength={120}
              onChange={(e) => set("author", e.target.value)}
              className={cn(field, "h-10")}
            />
          </label>
          <label className="block">
            <span className={label}>Adresse de la page</span>
            <input
              value={draft.slug}
              maxLength={120}
              placeholder="Créée à partir du titre"
              onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
              className={cn(field, "h-10 font-mono text-[13px]")}
            />
            {status === "published" ? (
              <span className="mt-1 block text-[12px] text-muted">
                Changer l&apos;adresse d&apos;une page publiée casse les liens déjà partagés.
              </span>
            ) : null}
          </label>
          {kind === "news" ? (
            <label className="block">
              <span className={label}>Article lié (adresse, facultatif)</span>
              <input
                value={draft.relatedSlug}
                maxLength={120}
                onChange={(e) => set("relatedSlug", e.target.value)}
                className={cn(field, "h-10 font-mono text-[13px]")}
              />
            </label>
          ) : null}
        </Card>

        <Card className="space-y-3 rounded-2xl p-5">
          <p className="text-[15px] font-semibold text-ink">Couverture</p>
          {resource?.has_cover_image ? (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element -- image importée, relue par la console */}
              <img src={cover} alt="" className="aspect-[16/9] w-full rounded-xl object-cover" />
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const result = await removeCover(resource.id);
                    if (result.ok) setResource(result.resource);
                    else setMessage({ tone: "danger", text: result.message });
                  })
                }
                className="mt-2 text-[13px] font-semibold text-danger hover:underline"
              >
                Retirer l&apos;image importée
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Photo du site">
              {COVER_CHOICES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  role="radio"
                  aria-checked={draft.coverChoice === c.key}
                  title={c.label}
                  onClick={() => set("coverChoice", c.key)}
                  className={cn(
                    "overflow-hidden rounded-lg ring-2 ring-offset-2 transition",
                    draft.coverChoice === c.key ? "ring-brand-600" : "ring-transparent hover:ring-line-strong",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- miniature locale */}
                  <img src={c.src} alt={c.label} className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              id="cover-file"
              onChange={(e) => onCover(e.target.files?.[0])}
            />
            <label
              htmlFor="cover-file"
              aria-disabled={!resource}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-line-strong py-2.5 text-[13px] font-semibold text-forest hover:bg-surface",
                !resource && "pointer-events-none opacity-50",
              )}
            >
              <ImageUp className="size-4" aria-hidden />
              {resource?.has_cover_image ? "Remplacer l'image" : "Importer une image"}
            </label>
            <p className="mt-1 text-[12px] text-muted">
              {resource
                ? "JPG, PNG ou WebP, 5 Mo au plus. Format paysage conseillé (2:1)."
                : "Enregistrez d'abord le brouillon pour importer une image."}
            </p>
          </div>
          <label className="block">
            <span className={label}>Description de l&apos;image (lecteurs d&apos;écran)</span>
            <input
              value={draft.coverAlt}
              maxLength={LIMITS.alt}
              placeholder="Ce que montre la photo"
              onChange={(e) => set("coverAlt", e.target.value)}
              className={cn(field, "h-10")}
            />
          </label>
        </Card>

        {resource && status === "draft" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Supprimer définitivement ce brouillon ?")) return;
              start(async () => {
                const result = await deleteDraft(resource.id);
                if (result && !result.ok) setMessage({ tone: "danger", text: result.message });
              });
            }}
            className="w-full text-center text-[13px] font-semibold text-danger hover:underline"
          >
            Supprimer le brouillon
          </button>
        ) : null}
      </aside>
    </div>
  );
}

function Field({
  label: text,
  hint,
  count,
  children,
}: {
  label: string;
  hint?: string;
  count?: [number, number];
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className={label}>
          {text}
          {hint ? <span className="ml-2 font-normal">{hint}</span> : null}
        </span>
        {count ? (
          <span className={cn("text-[11px] text-muted", count[0] > count[1] * 0.9 && "text-gold-deep")}>
            {count[0]} / {count[1]}
          </span>
        ) : null}
      </span>
      {children}
    </label>
  );
}

function IconButton({
  label: text,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={text}
      title={text}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function SmallButton({
  onClick,
  disabled,
  className,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[12px] font-semibold text-forest hover:bg-subtle disabled:opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}
