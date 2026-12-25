import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  contactSchema,
  DEMO_SUBJECT,
  OFFER_SUBJECT,
  offerById,
  PROFILES,
  SUBJECTS,
  type OfferId,
} from "@/lib/contact";
import { Link } from "@tanstack/react-router";
import { submitContact } from "@/lib/submissions";

type Errors = Partial<
  Record<"fullName" | "email" | "organization" | "profile" | "subject" | "message", string>
>;

const fieldClass =
  "block w-full rounded-2xl border border-border bg-paper px-4 py-3.5 text-base text-ink outline-none transition-colors placeholder:text-ink-soft/60 focus:border-leaf focus:ring-2 focus:ring-leaf/25 aria-[invalid=true]:border-destructive";

function Field({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold text-forest"
      >
        {label}
        {optional && <span className="text-xs font-normal text-ink-soft">Facultatif</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function ContactForm({
  variant = "full",
  defaultSubject,
  offer,
  idPrefix = "contact",
}: {
  variant?: "full" | "compact";
  defaultSubject?: string;
  /** Offre choisie sur la page /offres. */
  offer?: OfferId;
  idPrefix?: string;
}) {
  const full = variant === "full";
  const chosen = offerById(offer);
  const [subject, setSubject] = useState(chosen ? OFFER_SUBJECT : (defaultSubject ?? ""));
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [serverError, setServerError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = String(fd.get(k) ?? "").trim();
      return v === "" ? undefined : v;
    };
    const parsed = contactSchema.safeParse({
      fullName: get("fullName") ?? "",
      email: get("email") ?? "",
      organization: get("organization"),
      profile: get("profile"),
      subject: get("subject"),
      message: get("message") ?? "",
      source: full ? "contact" : "accueil",
      ...(chosen && subject === OFFER_SUBJECT ? { offer: chosen.id } : {}),
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        if (key && !next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setStatus("sending");
    setServerError("");
    try {
      await submitContact({ data: parsed.data, trap: String(fd.get("website") ?? "") });
      setStatus("sent");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Envoi impossible pour le moment.");
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div
        role="status"
        className="flex flex-col items-center rounded-[2rem] bg-mist px-6 py-14 text-center"
      >
        <CheckCircle2 className="h-12 w-12 text-leaf" />
        <p className="mt-5 text-2xl font-semibold text-forest">
          Merci, votre demande est bien reçue.
        </p>
        <p className="mt-3 max-w-md text-ink-soft">
          Notre équipe revient vers vous très vite à l'adresse indiquée.
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-7 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          Envoyer une autre demande
        </button>
      </div>
    );
  }

  const id = (k: string) => `${idPrefix}-${k}`;
  const aria = (k: keyof Errors) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${id(k)}-error` : undefined,
  });

  return (
    <form noValidate onSubmit={onSubmit} className="relative grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={id("fullName")} label="Nom et prénom" error={errors.fullName}>
          <input
            id={id("fullName")}
            name="fullName"
            autoComplete="name"
            required
            className={fieldClass}
            {...aria("fullName")}
          />
        </Field>
        <Field id={id("email")} label="Adresse e-mail" error={errors.email}>
          <input
            id={id("email")}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            className={fieldClass}
            {...aria("email")}
          />
        </Field>
      </div>

      {full && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id={id("organization")} label="Organisation" optional error={errors.organization}>
            <input
              id={id("organization")}
              name="organization"
              autoComplete="organization"
              className={fieldClass}
              {...aria("organization")}
            />
          </Field>
          <Field id={id("profile")} label="Profil" optional error={errors.profile}>
            <select
              id={id("profile")}
              name="profile"
              defaultValue={chosen?.profile ?? ""}
              className={fieldClass}
              {...aria("profile")}
            >
              <option value="">Sélectionnez votre profil</option>
              {PROFILES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <Field id={id("subject")} label="Objet de la demande" error={errors.subject}>
        <select
          id={id("subject")}
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={fieldClass}
          {...aria("subject")}
        >
          <option value="">Sélectionnez un objet</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>

      {chosen && subject === OFFER_SUBJECT && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-l-4 border-leaf bg-leaf/10 px-4 py-3 text-[0.95rem] leading-relaxed text-forest">
          <span>
            Offre choisie : <strong>{chosen.label}</strong>. Indiquez votre organisation et le
            nombre de producteurs concernés ; nous vous recontactons pour la mise en place.
          </span>
          <Link to="/offres" className="text-sm font-semibold underline-offset-2 hover:underline">
            Changer d'offre
          </Link>
        </p>
      )}

      {subject === DEMO_SUBJECT && (
        <p className="rounded-2xl border-l-4 border-sun bg-sun/10 px-4 py-3 text-[0.95rem] leading-relaxed text-forest">
          Présentez-nous votre organisation et vos besoins. Notre équipe vous recontactera pour
          organiser une démonstration de PEST AI OS.
        </p>
      )}

      <Field id={id("message")} label="Message" error={errors.message}>
        <textarea
          id={id("message")}
          name="message"
          rows={full ? 6 : 4}
          placeholder={
            chosen && subject === OFFER_SUBJECT
              ? "Votre organisation, la zone, les cultures et le nombre de producteurs concernés…"
              : "Décrivez brièvement votre besoin ou votre projet..."
          }
          className={cn(fieldClass, "resize-y")}
          {...aria("message")}
        />
      </Field>

      {/* Champ piège : invisible pour un humain, rempli par les robots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={id("website")}>Ne pas remplir</label>
        <input id={id("website")} name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <p className="text-xs leading-relaxed text-ink-soft">
        En envoyant ce formulaire, vous acceptez que PEST AI utilise ces informations pour vous
        répondre, comme décrit dans notre{" "}
        <Link
          to="/confidentialite"
          className="font-semibold text-forest underline-offset-2 hover:underline"
        >
          politique de confidentialité
        </Link>
        .
      </p>

      {status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="group inline-flex h-[3.6rem] w-full items-center justify-between gap-5 rounded-full bg-forest py-1.5 pr-1.5 pl-6 text-[0.95rem] font-semibold text-on-dark shadow-pill transition-transform duration-300 hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-80 sm:w-auto sm:self-start"
      >
        <span>{status === "sending" ? "Envoi en cours…" : "Envoyer ma demande"}</span>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-leaf">
          {status === "sending" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          )}
        </span>
      </button>
    </form>
  );
}
