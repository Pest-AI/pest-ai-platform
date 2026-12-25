/**
 * Central editorial content for PEST AI: news (Actualités) and long-form articles (Blog & Insights).
 * Pages and the landing carousel read from here only. To plug in a CMS later, replace the arrays
 * below with fetched data of the same shape — the pages do not need to change.
 */
import aerialPlots from "@/assets/aerial-plots.jpg";
import valley from "@/assets/solutions-valley-aerial.jpg";

export const BLOG_CATEGORIES = [
  "Agriculture augmentée",
  "Souveraineté des données agricoles",
  "Intelligence géospatiale",
  "Intelligence artificielle agricole",
  "Finance agricole intelligente",
  "Futur des systèmes agricoles",
] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const NEWS_CATEGORIES = [
  "Entreprise",
  "Innovation",
  "Produit",
  "Terrain",
  "Partenariats",
  "Événements",
] as const;
export type NewsCategory = (typeof NEWS_CATEGORIES)[number];

export type ContentSection = {
  id: string;
  heading: string;
  paragraphs: string[];
  keyPoints?: string[];
};

export type NewsItem = {
  slug: string;
  title: string;
  category: NewsCategory;
  date: string; // ISO
  excerpt: string;
  cover: string;
  coverAlt: string;
  /** Demo content not yet validated as a real announcement. */
  provisional: boolean;
  context: string;
  sections: ContentSection[];
  relatedArticle?: string;
};

export type Article = {
  slug: string;
  title: string;
  category: BlogCategory;
  date: string; // ISO
  author: string;
  excerpt: string;
  intro: string;
  cover: string;
  coverAlt: string;
  sections: ContentSection[];
  sources: { label: string; url?: string }[];
};

/** Official PEST AI announcements. Empty until real news is validated — pages show a "coming soon" state. */
export const NEWS: NewsItem[] = [];

export const ARTICLES: Article[] = [
  {
    slug: "identite-numerique-parcelles",
    title:
      "La prochaine révolution agricole africaine ne se jouera pas uniquement dans les champs. Elle se jouera dans les données.",
    category: "Souveraineté des données agricoles",
    date: "2026-11-18",
    author: "Équipe éditoriale PEST AI",
    excerpt:
      "Une grande partie de l'activité agricole africaine reste peu documentée. Pourquoi une infrastructure de données, fondée sur l'histoire de chaque parcelle, devient une condition de la transformation agricole.",
    intro:
      "On parle souvent de semences, d'engrais, d'irrigation ou de mécanisation. Ces leviers restent essentiels. Mais une autre condition, plus discrète, détermine de plus en plus la capacité d'un système agricole à progresser : sa capacité à se connaître lui-même. Savoir où se trouvent les parcelles, ce qui y pousse, comment elles ont évolué et à quels risques elles sont exposées. Autrement dit, disposer de données.",
    cover: aerialPlots,
    coverAlt: "Vue aérienne d'une mosaïque de parcelles agricoles",
    sections: [
      {
        id: "deficit",
        heading: "Un déficit de données agricoles structurées",
        paragraphs: [
          "Dans de nombreuses régions d'Afrique, l'agriculture familiale représente une part majeure de la production et de l'emploi. Pourtant, une partie importante de cette activité reste peu visible pour les systèmes d'information : les parcelles ne sont pas toujours délimitées, les rendements sont estimés plutôt que mesurés, et l'historique des cultures repose souvent sur la mémoire des producteurs.",
          "Ce déficit n'est pas un manque de savoir. Les producteurs connaissent intimement leurs terres. Le problème est que ce savoir n'est ni structuré, ni partagé, ni transmissible sous une forme exploitable par ceux qui accompagnent, financent ou assurent l'agriculture.",
          "Les conséquences sont concrètes. Une coopérative peine à suivre précisément la campagne de ses membres. Un programme de développement mesure difficilement son impact réel. Une banque, faute d'éléments fiables, considère le crédit agricole comme trop risqué. Le manque de données devient alors un frein économique à part entière.",
        ],
        keyPoints: [
          "Le savoir agricole existe, mais il est rarement structuré et partagé.",
          "Le manque de données fiables freine le suivi, l'évaluation et le financement.",
        ],
      },
      {
        id: "histoire",
        heading: "Connaître une parcelle ne suffit plus : il faut documenter son histoire",
        paragraphs: [
          "Une localisation GPS indique où se trouve une parcelle. Elle ne dit rien de ce qui s'y est passé. Or c'est l'histoire d'une parcelle — successions de cultures, épisodes de sécheresse, attaques de ravageurs, pratiques adoptées, rendements obtenus — qui permet de comprendre son potentiel et ses fragilités.",
          "Une photographie à un instant donné ne suffit pas pour prendre de bonnes décisions. C'est la continuité de l'observation qui crée de la valeur : comparer une saison à la précédente, repérer une dégradation progressive, mesurer l'effet d'un changement de pratique.",
        ],
      },
      {
        id: "identite",
        heading: "L'identité numérique des parcelles agricoles",
        paragraphs: [
          "Pour qu'une histoire puisse s'écrire, il faut un point d'ancrage stable. C'est le rôle d'une identité numérique de parcelle : un identifiant unique et durable auquel se rattachent, au fil du temps, toutes les informations qui la concernent.",
          "Ce principe peut sembler simple, il est pourtant structurant. Sans identifiant commun, chaque acteur constitue ses propres listes, avec ses propres conventions, et les données ne se rencontrent jamais. Avec un identifiant partagé, une observation de terrain, une image satellite et une donnée de rendement peuvent enfin être reliées à la même réalité physique.",
          "L'identité numérique ne remplace pas les droits fonciers ni les institutions existantes. Elle constitue une couche d'information qui rend la parcelle lisible, comparable et suivie dans le temps.",
        ],
        keyPoints: [
          "Un identifiant unique et durable relie toutes les données d'une même parcelle.",
          "Il permet à des acteurs différents de parler de la même réalité.",
        ],
      },
      {
        id: "terrain",
        heading: "La collecte et la traçabilité des données de terrain",
        paragraphs: [
          "Aucune technologie ne remplace l'observation de terrain. Les relevés effectués par les agents, les agronomes et les producteurs eux-mêmes apportent ce que les capteurs à distance ne voient pas : l'état réel d'une plante, la nature d'un symptôme, la pratique effectivement appliquée.",
          "La difficulté tient à la régularité et à la fiabilité de cette collecte. Elle suppose des outils adaptés aux conditions réelles — connexion intermittente, téléphones simples, diversité des langues — et des protocoles clairs pour que chaque donnée soit datée, localisée et attribuée.",
          "La traçabilité naît de cette rigueur. Une donnée dont on connaît l'origine, la date et le contexte peut être vérifiée, contestée ou confirmée. C'est ce qui la rend utile au-delà de celui qui l'a collectée.",
        ],
      },
      {
        id: "satellite",
        heading: "L'apport de l'imagerie satellitaire et des données géospatiales",
        paragraphs: [
          "L'imagerie satellitaire a profondément changé l'échelle d'observation. Des programmes publics comme Copernicus, avec les satellites Sentinel-2, mettent à disposition des images gratuites et régulières permettant de suivre l'évolution de la végétation sur de grandes surfaces.",
          "Ces images ne prennent toutefois tout leur sens qu'une fois rattachées à des parcelles identifiées et confrontées aux observations du sol. Un indice de végétation en baisse peut signaler un stress hydrique, une maladie ou simplement une récolte : seul le croisement avec le terrain permet de trancher.",
          "La force de l'approche géospatiale réside donc dans la combinaison : la vue d'ensemble du satellite, la précision du terrain et la continuité apportée par l'identité de parcelle.",
        ],
      },
      {
        id: "information",
        heading: "Transformer les données en informations exploitables",
        paragraphs: [
          "Accumuler des données ne suffit pas. Une base d'informations n'a de valeur que si elle aide quelqu'un à décider : intervenir sur une parcelle, ajuster un calendrier, orienter un appui, accorder un crédit.",
          "Cela suppose de traduire des données brutes en signaux compréhensibles par chaque acteur. Le producteur a besoin d'une recommandation claire, dans sa langue. La coopérative a besoin d'une vue d'ensemble de ses membres. L'institution financière a besoin d'indicateurs de risque cohérents et vérifiables.",
          "C'est ici que l'intelligence artificielle peut jouer un rôle, à condition d'être alimentée par des données de qualité et validée par des experts agronomes.",
        ],
      },
      {
        id: "finance",
        heading: "Traçabilité, productivité, financement et assurance",
        paragraphs: [
          "Les liens entre ces quatre dimensions sont étroits. Une parcelle documentée est une parcelle dont on peut suivre la productivité. Une productivité mesurée permet d'évaluer un risque. Un risque évalué peut être financé ou assuré.",
          "L'accès au crédit et à l'assurance reste un défi majeur pour de nombreux producteurs africains, en partie parce que les institutions manquent d'informations fiables à l'échelle de l'exploitation. Des données traçables ne résolvent pas tout, mais elles réduisent une part de l'incertitude qui freine ces services.",
          "La traçabilité répond aussi à des attentes croissantes des marchés, qui demandent de plus en plus à connaître l'origine des produits et les conditions de leur production.",
        ],
        keyPoints: [
          "Documenter permet de mesurer ; mesurer permet d'évaluer un risque.",
          "Des données fiables réduisent l'incertitude qui freine crédit et assurance.",
        ],
      },
      {
        id: "perspectives",
        heading: "Vers une infrastructure de données agricoles en Afrique",
        paragraphs: [
          "Construire une telle infrastructure ne relève pas d'un outil isolé. Elle repose sur des identifiants communs, des méthodes de collecte fiables, des capacités d'analyse et des règles claires sur la propriété et l'usage des données.",
          "Cette dernière question est centrale. Les données agricoles décrivent le travail et le patrimoine des producteurs. Leur gouvernance doit garantir que la valeur créée bénéficie d'abord à ceux qui les produisent, dans le respect des cadres nationaux de protection des données.",
          "La prochaine révolution agricole africaine se jouera donc aussi dans la capacité du continent à documenter ses propres réalités, avec ses propres outils, et à faire de ces données un bien au service de ses agriculteurs.",
        ],
      },
    ],
    sources: [
      {
        label: "ESA — Copernicus Sentinel-2 (SentiWiki)",
        url: "https://sentiwiki.copernicus.eu/web/sentinel-2",
      },
      {
        label: "FAO — The State of Food and Agriculture 2025",
        url: "https://www.fao.org/publications/sofa/2025",
      },
      {
        label: "AGRA — Africa Agriculture Status Report (série de rapports)",
        url: "https://agra.org/archive/resource-library",
      },
    ],
  },
  {
    slug: "intelligence-artificielle-agricole-afrique",
    title: "L'Afrique peut-elle construire sa propre intelligence artificielle agricole ?",
    category: "Intelligence artificielle agricole",
    date: "2026-11-04",
    author: "Équipe éditoriale PEST AI",
    excerpt:
      "Données locales, zones agroécologiques, langues, rôle des agronomes : les conditions pour bâtir une IA agricole qui comprend vraiment les réalités africaines.",
    intro:
      "L'intelligence artificielle promet de transformer l'agriculture : diagnostics de maladies, prévisions de rendement, conseils personnalisés. Mais une question précède toutes les autres. Une IA conçue ailleurs, entraînée sur d'autres sols, d'autres climats et d'autres pratiques, peut-elle réellement comprendre une parcelle de mil du bassin arachidier ou une rizière de la vallée du fleuve Sénégal ?",
    cover: valley,
    coverAlt: "Vue aérienne d'une vallée agricole",
    sections: [
      {
        id: "modeles-generiques",
        heading: "Les limites des modèles génériques appliqués à l'agriculture",
        paragraphs: [
          "Les grands modèles d'IA sont impressionnants par leur polyvalence. Mais l'agriculture est un domaine profondément local. Une même maladie peut se manifester différemment selon la variété, le climat et le stade de la culture. Une recommandation pertinente dans un système irrigué intensif peut être inadaptée, voire risquée, dans un système pluvial familial.",
          "Un modèle qui n'a jamais vu ces contextes produit des réponses plausibles, mais pas nécessairement justes. En agriculture, une réponse plausible mais fausse a un coût : un traitement inutile, une intervention tardive, une perte de récolte.",
        ],
        keyPoints: [
          "L'agriculture est un domaine local : le contexte change la bonne réponse.",
          "Une réponse plausible mais fausse a un coût réel pour le producteur.",
        ],
      },
      {
        id: "donnees-locales",
        heading: "Le manque de données agricoles locales et contextualisées",
        paragraphs: [
          "Une IA apprend de ce qu'on lui montre. Or les jeux de données agricoles disponibles publiquement sont largement issus d'autres régions du monde. Les cultures africaines, leurs ravageurs et leurs maladies y sont sous-représentés.",
          "Construire une IA agricole adaptée suppose donc d'abord de constituer des données locales : images de symptômes prises au champ, observations datées et localisées, résultats de récolte, conditions climatiques associées. Ce travail est lent, coûteux et exigeant. Il est aussi incontournable.",
        ],
      },
      {
        id: "agroecologie",
        heading: "Les spécificités des cultures et des zones agroécologiques africaines",
        paragraphs: [
          "Du Sahel aux zones soudaniennes, des vallées irriguées aux zones côtières, la diversité agroécologique de l'Afrique de l'Ouest est considérable. Mil, sorgho, arachide, niébé, riz, maraîchage : chaque culture répond à des logiques propres.",
          "Les systèmes de production eux-mêmes diffèrent : associations de cultures, petites parcelles, calendriers dépendants des pluies. Une IA utile doit intégrer cette diversité plutôt que la gommer.",
        ],
      },
      {
        id: "terrain",
        heading: "L'importance des observations de terrain",
        paragraphs: [
          "Les données de terrain sont le socle de toute IA agricole crédible. Elles servent à entraîner les modèles, mais aussi à les évaluer : un modèle n'est fiable que s'il a été confronté à la réalité du champ.",
          "Cela implique des réseaux d'observateurs, des protocoles de collecte rigoureux et des outils capables de fonctionner dans des conditions de connectivité limitées. La qualité d'une IA agricole se joue autant dans ces chaînes de collecte que dans les algorithmes.",
        ],
      },
      {
        id: "teledetection",
        heading: "L'imagerie satellitaire et la télédétection",
        paragraphs: [
          "La télédétection apporte ce que le terrain ne peut offrir seul : une couverture large et régulière. Les images publiques de missions comme Sentinel-2 permettent de suivre la végétation, d'estimer des surfaces cultivées et de repérer des anomalies.",
          "Les petites parcelles, les cultures associées et la couverture nuageuse en saison des pluies compliquent cependant l'analyse. C'est pourquoi l'imagerie gagne à être combinée aux observations au sol et à des identifiants de parcelles stables.",
        ],
      },
      {
        id: "langues",
        heading: "Les langues africaines et les interfaces conversationnelles",
        paragraphs: [
          "Une IA agricole qui ne parle pas la langue des producteurs reste hors de portée d'une grande partie d'entre eux. Le wolof, le pulaar, le sérère ou le mandingue sont parlés par des millions de personnes, mais restent encore peu représentés dans les technologies vocales et linguistiques.",
          "Les interfaces vocales ouvrent une voie prometteuse : recevoir une alerte, poser une question, écouter une recommandation, sans avoir besoin de lire. Développer ces capacités demande des corpus linguistiques locaux et un travail spécifique sur le vocabulaire agricole. C'est un chantier de long terme, qui relève autant de la recherche que de l'ingénierie.",
        ],
        keyPoints: [
          "Parler la langue du producteur est une condition d'accès, pas un détail.",
          "Les interfaces vocales exigent des corpus locaux encore à construire.",
        ],
      },
      {
        id: "agronomes",
        heading: "Le rôle indispensable des agronomes",
        paragraphs: [
          "L'IA ne remplace pas l'expertise agronomique. Elle la prolonge. Ce sont les agronomes qui définissent les bonnes questions, annotent les données, vérifient les diagnostics et décident si une recommandation est acceptable.",
          "Cette validation humaine est une garantie de sécurité. Elle permet aussi d'améliorer continuellement les modèles en corrigeant leurs erreurs. Une IA agricole responsable se construit en boucle avec ceux qui connaissent le terrain.",
        ],
      },
      {
        id: "infrastructures",
        heading: "Construire des infrastructures locales d'intelligence agricole",
        paragraphs: [
          "La question de la souveraineté technologique se pose ici concrètement. Si les données agricoles africaines sont collectées, traitées et valorisées ailleurs, la valeur et la capacité de décision s'éloignent des acteurs qui les produisent.",
          "Construire des infrastructures locales — capacités de collecte, de stockage, d'analyse et de développement de modèles — permet de garder la maîtrise de ces choix. Cela ne signifie pas s'isoler : la coopération internationale, la recherche partagée et les données publiques restent précieuses. Cela signifie être en mesure de décider.",
        ],
      },
      {
        id: "perspectives",
        heading: "Les perspectives pour l'agriculture ouest-africaine",
        paragraphs: [
          "La réponse à la question posée est donc nuancée. Oui, l'Afrique peut construire sa propre intelligence artificielle agricole — mais pas en important simplement des modèles. Elle le fera en constituant des données locales, en s'appuyant sur ses agronomes, en intégrant ses langues et en bâtissant des infrastructures dont elle garde la maîtrise.",
          "Plusieurs de ces capacités relèvent encore de la perspective et demandent des années de travail. C'est précisément pourquoi il faut commencer maintenant, parcelle après parcelle, donnée après donnée.",
        ],
      },
    ],
    sources: [
      {
        label: "ESA — Copernicus Sentinel-2 (SentiWiki)",
        url: "https://sentiwiki.copernicus.eu/web/sentinel-2",
      },
      {
        label: "FAO — Digital agriculture",
        url: "https://www.fao.org/digital-agriculture/home/en",
      },
    ],
  },
];

const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);

export const getNews = () => [...NEWS].sort(byDateDesc);
export const getArticles = () => [...ARTICLES].sort(byDateDesc);
export const getNewsBySlug = (slug: string) => NEWS.find((n) => n.slug === slug);
export const getArticleBySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug);

export function readingMinutes(sections: ContentSection[], intro = "") {
  const words = [
    intro,
    ...sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.keyPoints ?? [])]),
  ]
    .join(" ")
    .split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Homepage "À la une" carousel. Add real announcements only — never placeholders. */
export type Announcement = {
  id: string;
  category: string;
  title: string;
  description: string;
  cta: string;
  href: string;
};

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: "programme-fournisseurs",
    category: "Programme Partenaires",
    title: "Fournisseurs agricoles : rejoignez l'écosystème PEST AI OS.",
    description:
      "Vous êtes fournisseur d'engrais, de semences ou de produits phytosanitaires ? Rejoignez notre réseau de partenaires et valorisez votre catalogue auprès des producteurs et des coopératives.",
    cta: "Découvrir le programme",
    href: "/partenaires/fournisseurs",
  },
];

/* ---------- Lot Ressources : ressources publiées depuis la console PEST AI ---------- */
import cooperative from "@/assets/cooperative-clean.jpg";
import {
  fetchRemoteList,
  fetchRemoteOne,
  remoteCoverUrl,
  type RemoteResource,
} from "@/lib/remote-resources";

/** Site photos the team can pick as a cover without uploading anything. */
export const COVER_CHOICES: { key: string; label: string; src: string }[] = [
  { key: "aerial-plots", label: "Parcelles vues du ciel", src: aerialPlots },
  { key: "valley", label: "Vallée agricole", src: valley },
  { key: "cooperative", label: "Coopérative", src: cooperative },
];

export const resolveCover = (value: string | null | undefined) =>
  COVER_CHOICES.find((c) => c.key === value)?.src ??
  (value && /^https:\/\//.test(value) ? value : aerialPlots);

const asBlogCategory = (c: string): BlogCategory =>
  (BLOG_CATEGORIES as readonly string[]).includes(c) ? (c as BlogCategory) : BLOG_CATEGORIES[0];
const asNewsCategory = (c: string): NewsCategory =>
  (NEWS_CATEGORIES as readonly string[]).includes(c) ? (c as NewsCategory) : NEWS_CATEGORIES[0];
const remoteCover = (r: RemoteResource) =>
  r.has_cover_image ? remoteCoverUrl(r) : resolveCover(r.cover_choice);

/** Ressource publiée dans la console PEST AI, au format des pages du site. */
export const remoteToArticle = (r: RemoteResource): Article => ({
  slug: r.slug,
  title: r.title,
  category: asBlogCategory(r.category),
  date: r.published_at.slice(0, 10),
  author: r.author,
  excerpt: r.excerpt,
  intro: r.intro,
  cover: remoteCover(r),
  coverAlt: r.cover_alt,
  sections: r.sections,
  sources: r.sources,
});

export const remoteToNews = (r: RemoteResource): NewsItem => ({
  slug: r.slug,
  title: r.title,
  category: asNewsCategory(r.category),
  date: r.published_at.slice(0, 10),
  excerpt: r.excerpt,
  cover: remoteCover(r),
  coverAlt: r.cover_alt,
  provisional: false,
  context: r.intro,
  sections: r.sections,
  ...(r.related_slug ? { relatedArticle: r.related_slug } : {}),
});

/** Les ressources de la console remplacent les articles fondateurs de même adresse. */
function merge<T extends { slug: string; date: string }>(remote: T[] | null, local: T[]): T[] {
  if (!remote) return [...local].sort(byDateDesc);
  const seen = new Set(remote.map((r) => r.slug));
  return [...remote, ...local.filter((l) => !seen.has(l.slug))].sort(byDateDesc);
}

/** Articles publiés : ceux de la console PEST AI, puis les articles fondateurs. */
export async function fetchAllArticles(): Promise<Article[]> {
  const remote = await fetchRemoteList("blog");
  return merge(remote?.map(remoteToArticle) ?? null, ARTICLES);
}

export async function fetchArticleBySlug(slug: string): Promise<Article | undefined> {
  const remote = await fetchRemoteOne("blog", slug);
  return remote ? remoteToArticle(remote) : getArticleBySlug(slug);
}

export async function fetchAllNews(): Promise<NewsItem[]> {
  const remote = await fetchRemoteList("news");
  return merge(remote?.map(remoteToNews) ?? null, NEWS);
}

export async function fetchNewsBySlug(slug: string): Promise<NewsItem | undefined> {
  const remote = await fetchRemoteOne("news", slug);
  return remote ? remoteToNews(remote) : getNewsBySlug(slug);
}
