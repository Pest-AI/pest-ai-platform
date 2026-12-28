import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, AtSign } from "lucide-react";
import { HeroFilm } from "@/components/film/HeroFilm";
import { useI18n } from "@/i18n";
import { contactKind } from "@/lib/contact";

export function Hero({ announcement }: { announcement?: ReactNode } = {}) {
  const { tr, lp } = useI18n();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [invalid, setInvalid] = useState(false);

  // L'e-mail ou le numéro saisi ici est repris dans le formulaire de demande de démo.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = email.trim();
    const kind = contactKind(value);
    if (!kind) {
      setInvalid(true);
      return;
    }
    void navigate({
      to: lp("/contact") as "/contact",
      search: { motif: "demo", ...(kind === "email" ? { email: value } : { tel: value }) },
    });
  }

  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep">
      {/* Atmosphere */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[46rem] bg-hero-glow md:h-[52rem]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-px bg-gradient-to-r from-transparent via-leaf-glow/60 to-transparent"
      />

      <div className="mx-auto max-w-[88rem] px-5 pt-32 text-center md:px-10 md:pt-40 lg:pt-36">
        {announcement}
        <h1
          className="mx-auto animate-rise text-[2.6rem] leading-[1.02] text-on-dark sm:text-6xl lg:text-[4.25rem] xl:text-[4.75rem]"
          style={{ animationDelay: "120ms" }}
        >
          <span className="block">{tr("Chaque parcelle suivie.", "Every plot tracked.")}</span>{" "}
          <span className="block text-sun">
            {tr("Chaque producteur finançable.", "Every farmer bankable.")}
          </span>
        </h1>

        <form
          noValidate
          onSubmit={onSubmit}
          className="mx-auto mt-10 max-w-[34rem] animate-rise"
          style={{ animationDelay: "400ms" }}
        >
          <div className="flex flex-col gap-2 rounded-[1.75rem] bg-on-dark/[0.08] p-2 ring-1 ring-line-dark backdrop-blur-md sm:flex-row sm:items-center sm:rounded-full">
            <label htmlFor="hero-email" className="sr-only">
              {tr("E-mail ou téléphone avec indicatif", "Email or phone number with country code")}
            </label>
            <span className="flex min-w-0 flex-1 items-center gap-3 pl-4">
              <AtSign className="size-5 shrink-0 text-on-dark-soft" aria-hidden />
              <input
                id="hero-email"
                type="text"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (invalid) setInvalid(false);
                }}
                placeholder={tr("E-mail ou téléphone (+221 …)", "Email or phone (+221 …)")}
                aria-invalid={invalid || undefined}
                aria-describedby={invalid ? "hero-email-error" : undefined}
                className="h-12 w-full min-w-0 bg-transparent text-base text-on-dark outline-none placeholder:text-on-dark-soft/80"
              />
            </span>
            <button
              type="submit"
              className="group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-sun pr-1.5 pl-5 text-[0.95rem] font-semibold text-sun-foreground shadow-pill transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-on-dark focus-visible:outline-none"
            >
              {tr("Demander une démo", "Book a demo")}
              <span className="grid size-9 place-items-center rounded-full bg-forest-deep text-sun transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-4" aria-hidden />
              </span>
            </button>
          </div>
          <p
            id="hero-email-error"
            role={invalid ? "alert" : undefined}
            className={invalid ? "mt-3 text-sm text-sun" : "mt-3 text-sm text-on-dark-soft"}
          >
            {invalid
              ? tr(
                  "Indiquez un e-mail, ou un numéro avec son indicatif (ex. +221 77 000 00 00).",
                  "Enter an email, or a phone number with its country code (e.g. +221 77 000 00 00).",
                )
              : tr(
                  "Notre équipe vous recontacte pour organiser une démonstration.",
                  "Our team will contact you to arrange a demonstration.",
                )}
          </p>
        </form>

        <div id="demo" className="relative mx-auto mt-14 max-w-[84rem] scroll-mt-24 md:mt-16">
          <div aria-hidden className="absolute -inset-x-[50vw] bottom-0 -z-10 h-[38%] bg-mist" />
          <div className="relative animate-rise" style={{ animationDelay: "560ms" }}>
            <div
              aria-hidden
              className="absolute inset-x-[10%] -top-8 -z-10 h-40 rounded-full bg-leaf/30 blur-3xl"
            />
            <HeroFilm onLight />
          </div>
        </div>
      </div>
    </section>
  );
}
