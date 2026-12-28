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
import { useI18n } from "@/i18n";

type Errors = Partial<
  Record<
    "fullName" | "email" | "phone" | "organization" | "profile" | "subject" | "message",
    string
  >
>;

/** Libellés anglais des choix du formulaire : les valeurs envoyées restent en français. */
const EN_LABELS: Record<string, string> = {
  "Producteur agricole": "Farmer",
  Coopérative: "Cooperative",
  "Agro-industriel / agrobusiness": "Agribusiness",
  "Institution / ONG": "Institution / NGO",
  "Banque / Assurance": "Bank / Insurance",
  "Partenaire technique": "Technical partner",
  Investisseur: "Investor",
  Autre: "Other",
  "Demander une démonstration": "Request a demo",
  "Souscrire à une offre": "Subscribe to a plan",
  Partenariat: "Partnership",
  "Informations sur PEST AI OS": "Information about PEST AI OS",
  "Presse et communication": "Press and media",
  "Indiquez votre nom et prénom.": "Please enter your full name.",
  "120 caractères maximum.": "120 characters maximum.",
  "Cette adresse e-mail ne semble pas valide.": "This email address does not look valid.",
  "160 caractères maximum.": "160 characters maximum.",
  "Choisissez l'objet de votre demande.": "Please choose a subject.",
  "Votre message est un peu court (10 caractères minimum).":
    "Your message is a little short (10 characters minimum).",
  "3000 caractères maximum.": "3,000 characters maximum.",
  "Indiquez le numéro avec son indicatif, par exemple +221 77 000 00 00.":
    "Enter the number with its country code, e.g. +221 77 000 00 00.",
  "Indiquez une adresse e-mail ou un numéro de téléphone.":
    "Please enter an email address or a phone number.",
};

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
  const { tr } = useI18n();
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-2 flex items-baseline justify-between gap-2 text-sm font-semibold text-forest"
      >
        {label}
        {optional && (
          <span className="text-xs font-normal text-ink-soft">{tr("Facultatif", "Optional")}</span>
        )}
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
  defaultEmail,
  defaultPhone,
  offer,
  idPrefix = "contact",
}: {
  variant?: "full" | "compact";
  defaultSubject?: string;
  /** Adresse déjà saisie dans le haut de l'accueil. */
  defaultEmail?: string;
  /** Numéro déjà saisi dans le haut de l'accueil. */
  defaultPhone?: string;
  /** Offre choisie sur la page /offres. */
  offer?: OfferId;
  idPrefix?: string;
}) {
  const { tr, lp, locale } = useI18n();
  const label = (s: string) => (locale === "en" ? (EN_LABELS[s] ?? s) : s);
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
      phone: get("phone") ?? "",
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
        if (key && !next[key]) next[key] = label(issue.message);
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
      setServerError(
        err instanceof Error
          ? label(err.message)
          : tr("Envoi impossible pour le moment.", "Unable to send right now."),
      );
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
          {tr("Merci, votre demande est bien reçue.", "Thank you, your request has been received.")}
        </p>
        <p className="mt-3 max-w-md text-ink-soft">
          {tr(
            "Notre équipe revient vers vous très vite à l'adresse indiquée.",
            "Our team will get back to you shortly at the address you provided.",
          )}
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-7 text-sm font-semibold text-leaf underline-offset-4 hover:underline"
        >
          {tr("Envoyer une autre demande", "Send another request")}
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
        <Field id={id("fullName")} label={tr("Nom et prénom", "Full name")} error={errors.fullName}>
          <input
            id={id("fullName")}
            name="fullName"
            autoComplete="name"
            required
            className={fieldClass}
            {...aria("fullName")}
          />
        </Field>
        <Field id={id("email")} label={tr("Adresse e-mail", "Email address")} error={errors.email}>
          <input
            id={id("email")}
            name="email"
            defaultValue={defaultEmail}
            type="email"
            inputMode="email"
            autoComplete="email"
            className={fieldClass}
            {...aria("email")}
          />
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={id("phone")}
          label={tr("Téléphone / WhatsApp", "Phone / WhatsApp")}
          error={errors.phone}
        >
          <input
            id={id("phone")}
            name="phone"
            defaultValue={defaultPhone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+221 77 000 00 00"
            className={fieldClass}
            {...aria("phone")}
          />
        </Field>
        <p className="self-end pb-3 text-sm leading-relaxed text-ink-soft">
          {tr(
            "Un e-mail ou un numéro avec son indicatif suffit pour que nous vous recontactions.",
            "An email or a phone number with its country code is enough for us to get back to you.",
          )}
        </p>
      </div>

      {full && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            id={id("organization")}
            label={tr("Organisation", "Organisation")}
            optional
            error={errors.organization}
          >
            <input
              id={id("organization")}
              name="organization"
              autoComplete="organization"
              className={fieldClass}
              {...aria("organization")}
            />
          </Field>
          <Field id={id("profile")} label={tr("Profil", "Profile")} optional error={errors.profile}>
            <select
              id={id("profile")}
              name="profile"
              defaultValue={chosen?.profile ?? ""}
              className={fieldClass}
              {...aria("profile")}
            >
              <option value="">{tr("Sélectionnez votre profil", "Select your profile")}</option>
              {PROFILES.map((p) => (
                <option key={p} value={p}>
                  {label(p)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <Field id={id("subject")} label={tr("Objet de la demande", "Subject")} error={errors.subject}>
        <select
          id={id("subject")}
          name="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className={fieldClass}
          {...aria("subject")}
        >
          <option value="">{tr("Sélectionnez un objet", "Select a subject")}</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </Field>

      {chosen && subject === OFFER_SUBJECT && (
        <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-l-4 border-leaf bg-leaf/10 px-4 py-3 text-[0.95rem] leading-relaxed text-forest">
          <span>
            {tr("Offre choisie :", "Chosen plan:")} <strong>{chosen.label}</strong>.{" "}
            {tr(
              "Indiquez votre organisation et le nombre de producteurs concernés ; nous vous recontactons pour la mise en place.",
              "Tell us your organisation and the number of farmers involved; we will contact you to set it up.",
            )}
          </span>
          <Link
            to={lp("/offres")}
            className="text-sm font-semibold underline-offset-2 hover:underline"
          >
            {tr("Changer d'offre", "Change plan")}
          </Link>
        </p>
      )}

      {subject === DEMO_SUBJECT && (
        <p className="rounded-2xl border-l-4 border-sun bg-sun/10 px-4 py-3 text-[0.95rem] leading-relaxed text-forest">
          {tr(
            "Présentez-nous votre organisation et vos besoins. Notre équipe vous recontactera pour organiser une démonstration de PEST AI OS.",
            "Tell us about your organisation and your needs. Our team will contact you to arrange a demonstration of PEST AI OS.",
          )}
        </p>
      )}

      <Field id={id("message")} label={tr("Message", "Message")} error={errors.message}>
        <textarea
          id={id("message")}
          name="message"
          rows={full ? 6 : 4}
          placeholder={
            chosen && subject === OFFER_SUBJECT
              ? tr(
                  "Votre organisation, la zone, les cultures et le nombre de producteurs concernés…",
                  "Your organisation, area, crops and number of farmers involved…",
                )
              : tr(
                  "Décrivez brièvement votre besoin ou votre projet...",
                  "Briefly describe your need or project...",
                )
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
        {tr(
          "En envoyant ce formulaire, vous acceptez que PEST AI utilise ces informations pour vous répondre, comme décrit dans notre",
          "By sending this form, you agree that PEST AI may use this information to reply to you, as described in our",
        )}{" "}
        <Link
          to="/confidentialite"
          className="font-semibold text-forest underline-offset-2 hover:underline"
        >
          {tr("politique de confidentialité", "privacy policy (in French)")}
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
        <span>
          {status === "sending"
            ? tr("Envoi en cours…", "Sending…")
            : tr("Envoyer ma demande", "Send my request")}
        </span>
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
