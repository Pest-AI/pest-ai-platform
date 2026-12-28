import {
  Handshake,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  MonitorPlay,
  Phone,
} from "lucide-react";
import { Nav } from "@/components/landing/Nav";
import { Footer } from "@/components/landing/FinalCta";
import { ContactForm } from "@/components/contact/ContactForm";
import {
  EMAIL,
  Eyebrow,
  LOCATION,
  PHONE_DISPLAY,
  PHONE_TEL,
  WHATSAPP_URL,
} from "@/components/landing/shared";
import { DEMO_SUBJECT, type OfferId } from "@/lib/contact";
import { useDict } from "@/i18n";

const CHANNELS = [
  {
    icon: MonitorPlay,
    title: "Démonstration",
    text: "Découvrez PEST AI OS en action, adapté à votre organisation.",
  },
  {
    icon: Handshake,
    title: "Partenariat",
    text: "Coopératives, institutions, financeurs : construisons ensemble.",
  },
  { icon: Megaphone, title: "Presse", text: "Interviews, informations et ressources sur PEST AI." },
];

const NEXT_STEPS = [
  {
    title: "Nous lisons votre demande",
    text: "Chaque message est lu par un membre de l'équipe PEST AI, pas par un robot.",
  },
  {
    title: "Un expert vous recontacte",
    text: "Nous revenons vers vous par e-mail ou par téléphone pour mieux comprendre votre besoin.",
  },
  {
    title: "Démo ou rendez-vous",
    text: "Nous vous présentons PEST AI OS ou construisons ensemble la suite de votre projet.",
  },
];

const CONTACT_EN: Record<string, string> = {
  Démonstration: "Demo",
  "Découvrez PEST AI OS en action, adapté à votre organisation.":
    "See PEST AI OS in action, tailored to your organisation.",
  Partenariat: "Partnership",
  "Coopératives, institutions, financeurs : construisons ensemble.":
    "Cooperatives, institutions, lenders: let's build together.",
  Presse: "Press",
  "Interviews, informations et ressources sur PEST AI.":
    "Interviews, information and resources about PEST AI.",
  "Nous lisons votre demande": "We read your request",
  "Chaque message est lu par un membre de l'équipe PEST AI, pas par un robot.":
    "Every message is read by a member of the PEST AI team, not by a bot.",
  "Un expert vous recontacte": "An expert gets back to you",
  "Nous revenons vers vous par e-mail ou par téléphone pour mieux comprendre votre besoin.":
    "We get back to you by email or phone to understand your needs better.",
  "Démo ou rendez-vous": "Demo or meeting",
  "Nous vous présentons PEST AI OS ou construisons ensemble la suite de votre projet.":
    "We show you PEST AI OS or work out the next steps of your project together.",
  "E-mail": "Email",
  Téléphone: "Phone",
  "Écrire sur WhatsApp": "Message us on WhatsApp",
  Adresse: "Address",
  "Cité Vauvert, Saint-Louis, Sénégal": "Cité Vauvert, Saint-Louis, Senegal",
  "Échangeons autour de vos projets agricoles.": "Let's talk about your agricultural projects.",
  "Vous souhaitez découvrir PEST AI OS, explorer une collaboration ou en savoir davantage sur nos solutions d'intelligence agricole ? Notre équipe est à votre écoute.":
    "Want to discover PEST AI OS, explore a collaboration or learn more about our agricultural intelligence solutions? Our team is here to listen.",
  "Votre demande": "Your request",
  "Quelques informations suffisent. Nous vous répondons rapidement.":
    "A few details are enough. We reply quickly.",
  Coordonnées: "Contact details",
  "Notre siège": "Our head office",
  "Saint-Louis, Sénégal": "Saint-Louis, Senegal",
  "Au plus près des producteurs de la vallée du fleuve, pour toute l'Afrique.":
    "Close to the farmers of the river valley, for the whole of Africa.",
  "Après votre message": "After your message",
  "Un échange simple, humain et rapide.": "A simple, personal and quick conversation.",
};

/** Page Contact, en français (/contact) et en anglais (/en/contact). */
export function ContactPage({
  motif,
  offre,
  email,
  tel,
}: {
  motif?: "demo" | undefined;
  offre?: OfferId | undefined;
  email?: string | undefined;
  tel?: string | undefined;
}) {
  const L = useDict(CONTACT_EN);
  const items = [
    { icon: Mail, label: "E-mail", value: EMAIL, href: `mailto:${EMAIL}` },
    { icon: Phone, label: "Téléphone", value: PHONE_DISPLAY, href: PHONE_TEL },
    {
      icon: MessageCircle,
      label: "WhatsApp",
      value: "Écrire sur WhatsApp",
      href: WHATSAPP_URL,
      external: true,
    },
    { icon: MapPin, label: "Adresse", value: LOCATION },
  ];
  return (
    <main className="overflow-x-clip">
      <Nav />
      <section className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-full bg-hero-glow" />
        <div className="mx-auto max-w-[80rem] px-5 pt-36 pb-40 text-center md:px-10 md:pt-44 md:pb-44">
          <p className="glass-dark mx-auto inline-flex animate-rise items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-sun" /> Contact
          </p>
          <h1 className="mx-auto mt-8 max-w-4xl animate-rise text-[2.4rem] leading-[1.04] md:text-6xl">
            {L("Échangeons autour de vos projets agricoles.")}
          </h1>
          <p className="mx-auto mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl">
            {L(
              "Vous souhaitez découvrir PEST AI OS, explorer une collaboration ou en savoir davantage sur nos solutions d'intelligence agricole ? Notre équipe est à votre écoute.",
            )}
          </p>
          <ul className="mx-auto mt-12 grid max-w-4xl gap-3 text-left sm:grid-cols-3">
            {CHANNELS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="glass-dark rounded-2xl p-5">
                <Icon className="h-5 w-5 text-sun" />
                <p className="mt-3 font-semibold">{L(title)}</p>
                <p className="mt-1 text-sm leading-relaxed text-on-dark-soft">{L(text)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-paper px-3 pb-16 md:px-6 md:pb-24">
        <div className="relative z-10 mx-auto -mt-28 grid max-w-[80rem] gap-6 md:-mt-32 lg:grid-cols-[1.6fr_1fr]">
          <div className="rounded-[2rem] border border-border bg-paper p-5 shadow-[0_30px_60px_-40px_var(--forest-deep)] sm:p-8 md:p-10">
            <h2 className="text-2xl text-forest md:text-3xl">{L("Votre demande")}</h2>
            <p className="mt-2 mb-7 text-ink-soft">
              {L("Quelques informations suffisent. Nous vous répondons rapidement.")}
            </p>
            <ContactForm
              variant="full"
              {...(motif === "demo" ? { defaultSubject: DEMO_SUBJECT } : {})}
              {...(offre ? { offer: offre } : {})}
              {...(email ? { defaultEmail: email } : {})}
              {...(tel ? { defaultPhone: tel } : {})}
            />
          </div>
          <aside className="flex flex-col gap-6 rounded-[2rem] bg-forest p-6 text-on-dark sm:p-8 md:p-10 lg:sticky lg:top-28 lg:self-start">
            <Eyebrow tone="light">{L("Coordonnées")}</Eyebrow>
            <ul className="mt-7 space-y-6">
              {items.map(({ icon: Icon, label, value, href, external }) => (
                <li key={label} className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-on-dark/10">
                    <Icon className="h-5 w-5 text-sun" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm text-on-dark-soft">{L(label)}</p>
                    {href ? (
                      <a
                        href={href}
                        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
                        className="font-semibold break-words hover:text-sun"
                      >
                        {L(value)}
                      </a>
                    ) : (
                      <p className="font-semibold">{L(value)}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="rounded-2xl border border-line-dark p-5">
              <p className="text-sm text-on-dark-soft">{L("Notre siège")}</p>
              <p className="mt-1 font-semibold">{L("Saint-Louis, Sénégal")}</p>
              <p className="mt-2 text-sm leading-relaxed text-on-dark-soft">
                {L("Au plus près des producteurs de la vallée du fleuve, pour toute l'Afrique.")}
              </p>
            </div>
          </aside>
        </div>
      </section>
      <section className="bg-paper px-5 pb-20 md:px-10 md:pb-28">
        <div className="mx-auto max-w-[80rem]">
          <Eyebrow>{L("Après votre message")}</Eyebrow>
          <h2 className="mt-5 max-w-2xl text-[2rem] leading-[1.08] text-forest md:text-5xl">
            {L("Un échange simple, humain et rapide.")}
          </h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {NEXT_STEPS.map((step, i) => (
              <li
                key={step.title}
                className="group relative overflow-hidden rounded-[1.75rem] border border-border bg-mist p-7 transition-colors duration-300 hover:bg-leaf-soft"
              >
                <span className="font-brand text-5xl font-bold text-leaf/25 transition-colors group-hover:text-leaf/50">
                  {i + 1}
                </span>
                <p className="mt-6 text-xl font-semibold text-forest">{L(step.title)}</p>
                <p className="mt-2 leading-relaxed text-ink-soft">{L(step.text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <Footer />
    </main>
  );
}
