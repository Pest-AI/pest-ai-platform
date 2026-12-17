/**
 * Accès réservé à l'équipe pour docs.pestai.africa (lot 13).
 *
 * Le portail décrit toutes les routes de l'API : il ne donne accès à aucune donnée (l'API exige
 * un compte), mais il n'a pas à être public. Vercel exécute ce fichier avant chaque page
 * (Routing Middleware) et demande un identifiant et un mot de passe d'équipe (authentification
 * HTTP « Basic », toujours sur HTTPS).
 *
 * Réglages dans Vercel (projet de la documentation → Settings → Environment Variables) :
 *   DOCS_USER      identifiant d'équipe (par défaut : « pestai »)
 *   DOCS_PASSWORD  mot de passe d'équipe, au moins 12 caractères
 * Sans mot de passe valable, le site reste fermé (« Documentation non configurée ») : on ne
 * l'ouvre jamais par oubli.
 */

export const config = {
  matcher: "/:path*",
};

const REALM = 'Basic realm="Documentation PEST AI OS", charset="UTF-8"';

/** Laisse passer la requête vers la page demandée (sans dépendance @vercel/functions). */
function next() {
  return new Response(null, { headers: { "x-middleware-next": "1" } });
}

/** Comparaison en temps constant : la durée ne révèle pas la longueur commune. */
function sameText(a, b) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  }
  return diff === 0;
}

function credentials(request) {
  const header = request.headers.get("authorization") || "";
  const [scheme, encoded] = header.split(" ");
  if (!encoded || scheme.toLowerCase() !== "basic") return null;
  try {
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
    const at = decoded.indexOf(":");
    return at < 0 ? null : { user: decoded.slice(0, at), password: decoded.slice(at + 1) };
  } catch {
    return null;
  }
}

/**
 * Point d'entrée appelé par Vercel. Attention : Vercel passe un second argument (le contexte
 * d'exécution), qui n'est pas l'environnement. Le mot de passe se lit donc toujours dans
 * process.env, jamais dans un argument.
 */
export default function middleware(request) {
  return checkAccess(request, process.env);
}

/** Décide de l'accès (séparé pour les tests). */
export function checkAccess(request, env) {
  const expectedUser = env.DOCS_USER || "pestai";
  const expectedPassword = env.DOCS_PASSWORD || "";
  if (expectedPassword.length < 12) {
    return new Response("Documentation non configurée : accès fermé.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const given = credentials(request);
  if (given && sameText(given.user, expectedUser) && sameText(given.password, expectedPassword)) {
    return next();
  }
  return new Response("Accès réservé à l'équipe PEST AI.", {
    status: 401,
    headers: {
      "WWW-Authenticate": REALM,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
