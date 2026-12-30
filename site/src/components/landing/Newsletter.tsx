import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Mail } from "lucide-react";
import { useI18n } from "@/i18n";

type Status = "idle" | "sending" | "done" | "error";

/** Bloc d'inscription à la lettre d'information, placé juste avant le pied de page. */
export function Newsletter() {
  const { tr } = useI18n();
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!consent) {
      setStatus("error");
      setError(
        tr("Cochez la case pour recevoir nos actualités.", "Tick the box to receive our news."),
      );
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent, website }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { detail?: string } | null;
        throw new Error(data?.detail ?? "");
      }
      setStatus("done");
    } catch (err) {
      setStatus("error");
      setError(
        (err instanceof Error && err.message) ||
          tr(
            "L'inscription n'a pas abouti. Réessayez dans un instant.",
            "Sign-up failed. Please try again shortly.",
          ),
      );
    }
  };

  return (
    <section aria-labelledby="newsletter-title" className="bg-paper px-3 pt-3 md:px-6 md:pt-6">
      <div className="mx-auto grid max-w-[90rem] items-center gap-8 rounded-[2.5rem] border border-border bg-mist px-6 py-10 md:px-16 md:py-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div>
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-leaf">
            <Mail className="h-4 w-4" /> {tr("Lettre d'information", "Newsletter")}
          </p>
          <h2
            id="newsletter-title"
            className="mt-3 text-[1.9rem] leading-[1.1] text-forest md:text-4xl"
          >
            {tr(
              "Suivez l'agriculture africaine qui se numérise.",
              "Follow African agriculture going digital.",
            )}
          </h2>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
            {tr(
              "Nouveautés de PEST AI, résultats de terrain et appels à partenariat, une fois par mois au plus.",
              "PEST AI news, field results and partnership calls, at most once a month.",
            )}
          </p>
        </div>

        {status === "done" ? (
          <p
            className="flex items-start gap-3 rounded-2xl bg-paper p-5 text-lg text-forest"
            role="status"
          >
            <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-leaf" />
            {tr(
              "Merci ! Votre inscription est confirmée. À très bientôt dans votre boîte de réception.",
              "Thank you! You're subscribed. See you soon in your inbox.",
            )}
          </p>
        ) : (
          <form onSubmit={submit} noValidate>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="sr-only" htmlFor="newsletter-email">
                {tr("Adresse e-mail", "Email address")}
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder={tr("Votre adresse e-mail", "Your email address")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-12 flex-1 rounded-full border border-border bg-paper px-5 text-base text-forest outline-none placeholder:text-ink-soft/70 focus:border-leaf focus:ring-2 focus:ring-leaf/30"
              />
              <button
                type="submit"
                disabled={status === "sending"}
                className="min-h-12 rounded-full bg-forest px-7 font-semibold text-on-dark transition hover:bg-forest-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun disabled:opacity-60"
              >
                {status === "sending"
                  ? tr("Inscription…", "Subscribing…")
                  : tr("S'inscrire", "Subscribe")}
              </button>
            </div>
            {/* Champ piège pour les robots, invisible pour les visiteurs. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="absolute -left-[9999px] h-0 w-0 opacity-0"
            />
            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-ink-soft">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--leaf)]"
              />
              <span>
                {tr(
                  "J'accepte de recevoir les actualités de PEST AI. Désinscription en un clic dans chaque e-mail.",
                  "I agree to receive PEST AI news. Unsubscribe in one click from any email.",
                )}{" "}
                <Link
                  to="/confidentialite"
                  className="font-medium text-forest underline underline-offset-2"
                >
                  {tr("Confidentialité", "Privacy")}
                </Link>
              </span>
            </label>
            {status === "error" && error ? (
              <p className="mt-3 text-sm font-medium text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        )}
      </div>
    </section>
  );
}
