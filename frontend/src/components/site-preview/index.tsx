/**
 * Lot Ressources : aperçu d'une ressource telle que pestai.africa l'affichera (en-tête vert,
 * pastille de catégorie, couverture arrondie, sommaire, lettrine, points clés, sources).
 */
import styles from "./site-preview.module.css";

export type PreviewSection = { id?: string; heading: string; paragraphs: string[]; keyPoints?: string[] };

export type PreviewResource = {
  kind: string;
  title: string;
  category: string;
  author: string;
  excerpt: string;
  intro: string;
  coverSrc: string | null;
  coverAlt: string;
  sections: PreviewSection[];
  sources: { label: string; url?: string }[];
  date: string | null;
};

function formatDate(iso: string | null) {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function readingMinutes(r: PreviewResource) {
  const words = [r.intro, ...r.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.keyPoints ?? [])])]
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function SitePreview({ resource: r, address }: { resource: PreviewResource; address: string }) {
  const news = r.kind === "news";
  const sections = r.sections.filter((s) => s.heading.trim() || s.paragraphs.some((p) => p.trim()));
  const sources = r.sources.filter((s) => s.label.trim());
  return (
    <div className={styles.root}>
      <div className={styles.bar}>
        <span>
          <strong>Aperçu</strong> · tel que le site l&apos;affichera
        </span>
        <span className="truncate">{address}</span>
      </div>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <p className={styles.crumbs}>
            Accueil › Ressources › {news ? "Actualités" : "Blog & Insights"}
          </p>
          <span className={styles.pill}>{r.category || "Catégorie"}</span>
          <h1 className={styles.title}>{r.title || <span className={styles.placeholder}>Titre de la ressource</span>}</h1>
          <p className={styles.excerpt}>
            {r.excerpt || <span className={styles.placeholder}>Résumé affiché sous le titre et sur les cartes.</span>}
          </p>
          <div className={styles.meta}>
            <span>{r.author}</span>
            <span>{formatDate(r.date)}</span>
            <span>{readingMinutes(r)} min de lecture</span>
          </div>
        </div>
      </header>
      <div className={styles.page}>
        <figure className={styles.cover} style={{ margin: "0 auto" }}>
          {r.coverSrc ? (
            // eslint-disable-next-line @next/next/no-img-element -- aperçu : image du site ou importée
            <img src={r.coverSrc} alt={r.coverAlt} />
          ) : (
            <div className={styles.coverEmpty}>Couverture</div>
          )}
        </figure>
        <div className={styles.grid}>
          <aside className={styles.toc}>
            {sections.length > 0 ? (
              <>
                <p className={styles.tocTitle}>Sommaire</p>
                <ol>
                  {sections.map((s, i) => (
                    <li key={`${i}-${s.heading}`}>{s.heading || "Section sans intertitre"}</li>
                  ))}
                </ol>
              </>
            ) : null}
          </aside>
          <div className={styles.article}>
            {r.intro ? <p className={styles.intro}>{r.intro}</p> : null}
            <div className={styles.body}>
              {sections.map((s, i) => (
                <section key={`${i}-${s.heading}`}>
                  <h2>{s.heading || <span className={styles.placeholder}>Intertitre</span>}</h2>
                  <div className={styles.paras}>
                    {s.paragraphs
                      .filter((p) => p.trim())
                      .map((p, j) => (
                        <p key={j}>{p}</p>
                      ))}
                  </div>
                  {s.keyPoints && s.keyPoints.some((k) => k.trim()) ? (
                    <aside className={styles.points}>
                      <p>Points clés</p>
                      <ul>
                        {s.keyPoints
                          .filter((k) => k.trim())
                          .map((k, j) => (
                            <li key={j}>{k}</li>
                          ))}
                      </ul>
                    </aside>
                  ) : null}
                </section>
              ))}
            </div>
            {sources.length > 0 ? (
              <section className={styles.sources}>
                <h2>Sources et références</h2>
                <ul>
                  {sources.map((s, i) => (
                    <li key={i}>
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer">
                          {s.label}
                        </a>
                      ) : (
                        s.label
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
