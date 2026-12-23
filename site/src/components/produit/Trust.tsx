import { Database, EyeOff, KeyRound, ShieldCheck, Smartphone, UserCheck } from "lucide-react";
import { FieldPhones } from "@/components/clients/visuals";
import { Eyebrow, Reveal } from "@/components/landing/shared";

const FIELD = [
  "Fonctionne sans réseau : les saisies partent à la synchronisation.",
  "Connexion rapide par code PIN sur le téléphone de l'agent.",
  "Diagnostic photo des maladies et ravageurs, revu par les agronomes.",
  "SMS de conseil aux producteurs qui l'ont accepté.",
];

const TRUST = [
  {
    icon: EyeOff,
    title: "Chiffres agrégés",
    text: "Les ONG et les institutions voient des chiffres par coopérative ; tout chiffre portant sur moins de 5 personnes est masqué.",
  },
  {
    icon: UserCheck,
    title: "Consentement du producteur",
    text: "Le producteur accepte ou refuse les SMS ; l'accès à ses parcelles suit des règles explicites.",
  },
  {
    icon: KeyRound,
    title: "Accès contrôlés",
    text: "Chaque personne voit ce que son rôle autorise ; la console d'administration exige une double authentification.",
  },
  {
    icon: Database,
    title: "Données sauvegardées",
    text: "La base de données est sauvegardée automatiquement chaque jour.",
  },
];

/** Page Produit : l'application terrain, puis la sécurité et la protection des données. */
export function Trust() {
  return (
    <>
      <section className="bg-mist px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto grid max-w-[88rem] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <Reveal>
            <Eyebrow>
              <Smartphone className="size-4" aria-hidden /> L'application terrain
            </Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
              Pensée pour les agents, là où le réseau ne passe pas.
            </h2>
            <ul className="mt-8 space-y-4">
              {FIELD.map((f) => (
                <li key={f} className="flex gap-3 text-lg leading-snug text-ink-soft">
                  <ShieldCheck className="mt-1 size-5 shrink-0 text-leaf" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={120}>
            <FieldPhones />
          </Reveal>
        </div>
      </section>
      <section
        id="donnees"
        className="scroll-mt-24 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-28"
      >
        <div className="mx-auto max-w-[88rem]">
          <Reveal className="max-w-3xl">
            <Eyebrow tone="light">Sécurité et données</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.05] md:text-5xl">
              Les données des producteurs restent protégées.
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t, i) => (
              <Reveal
                key={t.title}
                delay={i * 100}
                className="rounded-[1.5rem] border border-line-dark p-7"
              >
                <span className="grid size-11 place-items-center rounded-full bg-on-dark/10 text-sun">
                  <t.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-6 text-xl">{t.title}</h3>
                <p className="mt-3 leading-relaxed text-on-dark-soft">{t.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
