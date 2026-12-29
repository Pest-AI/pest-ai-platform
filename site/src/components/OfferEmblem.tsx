/**
 * Emblème d'une offre PEST AI, repris de la plaquette (26/12/2026) : carré arrondi de la couleur
 * de l'offre, initiale du nom commercial et point d'accent. Le même sur le site et dans la
 * console. Une offre créée plus tard prend les couleurs de Bennoo et l'initiale de son nom.
 */
const PALETTE: Record<string, { bg: string; letter: string; dot: string }> = {
  pilote: { bg: "#3a9442", letter: "#ffffff", dot: "#e8aa17" },
  cooperative: { bg: "#184429", letter: "#ffffff", dot: "#e8aa17" },
  programme: { bg: "#0b1929", letter: "#ffffff", dot: "#e8aa17" },
  "agro-industrie": { bg: "#e8aa17", letter: "#184429", dot: "#ffffff" },
  financement: { bg: "#184429", letter: "#e8aa17", dot: "#ffffff" },
};
const DEFAULT = PALETTE["cooperative"]!;

export function OfferEmblem({
  code,
  brand,
  className,
}: {
  code: string;
  brand: string;
  className?: string;
}) {
  const p = PALETTE[code] ?? DEFAULT;
  const initial = (brand.trim()[0] ?? "P").toUpperCase();
  return (
    <svg
      viewBox="0 0 48 48"
      role="img"
      aria-label={`Logo de l'offre ${brand}`}
      className={className}
    >
      <rect width="48" height="48" rx="13" fill={p.bg} />
      <text
        x="22"
        y="35"
        textAnchor="middle"
        fontSize="29"
        fontWeight="700"
        fill={p.letter}
        style={{ fontFamily: "'Century Gothic', CenturyGothic, AppleGothic, sans-serif" }}
      >
        {initial}
      </text>
      <circle cx="36.5" cy="12.5" r="4.2" fill={p.dot} />
    </svg>
  );
}
