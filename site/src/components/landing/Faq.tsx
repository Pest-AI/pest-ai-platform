import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ArrowUpRight, Mail, Phone, Plus } from "lucide-react";
import { EMAIL, Eyebrow, LOCATION, PHONE_DISPLAY, PHONE_TEL, Reveal, WHATSAPP_URL } from "./shared";

const FAQS: { q: string; a: string }[] = [
  {
    q: "Qu'est-ce que PEST AI ?",
    a: "PEST AI est une infrastructure d'intelligence agricole. Elle donne à chaque parcelle une identité numérique unique et transforme les données du terrain, l'imagerie satellite et l'IA en décisions utiles pour les producteurs, les coopératives, les institutions et les acteurs du financement agricole.",
  },
  {
    q: "En quoi PEST AI OS est-il différent d'un logiciel agricole classique ?",
    a: "PEST AI OS n'est pas une simple application de gestion. C'est le socle qui réunit au même endroit l'identité des parcelles (AgroID), les mesures du terrain (AgroShield), l'analyse des données (PEST AI Cloud) et les conseils vocaux en langues locales (Fary TTS). Producteurs, coopératives, banques et institutions travaillent enfin sur la même base.",
  },
  {
    q: "Comment fonctionne AgroID ?",
    a: "AgroID attribue à chaque parcelle un identifiant unique et durable. Il rassemble sa localisation, son historique de cultures, la nature de ses sols, la météo et les observations du terrain. Résultat : chaque parcelle devient traçable et sert de référence fiable à tous les partenaires.",
  },
  {
    q: "PEST AI parle-t-il la langue des producteurs ?",
    a: "Oui. Avec Fary TTS, les alertes, les prévisions météo et les recommandations sont transmises en messages vocaux clairs, en wolof, pulaar, sérère, mandingue et français, directement sur le téléphone des producteurs, même ceux qui ne lisent pas.",
  },
  {
    q: "PEST AI fonctionne-t-il sans connexion Internet ?",
    a: "Oui. PEST AI est pensé pour les zones peu connectées : les analyses se font sur place et les données se synchronisent automatiquement dès que le réseau revient.",
  },
  {
    q: "À quoi sert AgroShield sur le terrain ?",
    a: "AgroShield est une station autonome installée sur des parcelles de référence. Elle mesure en continu la température, l'humidité et la pression des ravageurs, puis envoie ces informations au PEST AI Cloud pour donner l'alerte avant que les dégâts ne soient visibles.",
  },
  {
    q: "À qui appartiennent les données collectées ?",
    a: "Aux producteurs et aux organisations qu'ils mandatent. Leur traitement respecte la loi sénégalaise sur la protection des données personnelles (CDP). Aucune donnée agricole n'est vendue ni cédée à des tiers à des fins publicitaires.",
  },
  {
    q: "Comment déployer PEST AI dans ma coopérative ou mon institution ?",
    a: "Le déploiement se fait pas à pas : identification et cartographie des parcelles avec AgroID, installation de parcelles de référence équipées d'AgroShield, puis formation de vos équipes et de vos producteurs dans leurs langues. Contactez-nous pour lancer une phase pilote.",
  },
  {
    q: "Qui porte PEST AI et où êtes-vous basés ?",
    a: `PEST AI est développé et opéré par Ecliptix SAS, société de technologies spécialisée dans les données et l'intelligence artificielle. Nos équipes sont basées à ${LOCATION}.`,
  },
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-16 bg-paper px-5 py-24 md:px-10 md:py-32">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">Questions fréquentes</Eyebrow>
          <h2 className="mt-6 text-[2.4rem] leading-[1.05] md:text-6xl">
            Tout ce qu'il faut savoir sur <span className="text-leaf">PEST AI.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
            Nos produits, nos solutions, nos données et notre accompagnement : les réponses aux
            questions que l'on nous pose le plus souvent.
          </p>
        </Reveal>

        <Reveal delay={120} className="mx-auto mt-14 max-w-4xl">
          <AccordionPrimitive.Root
            type="single"
            collapsible
            defaultValue="faq-0"
            className="space-y-3"
          >
            {FAQS.map((f, i) => (
              <AccordionPrimitive.Item
                key={f.q}
                value={`faq-${i}`}
                className="group overflow-hidden rounded-[1.5rem] bg-mist ring-1 ring-transparent transition-[background-color,box-shadow] duration-500 hover:ring-leaf/30 data-[state=open]:bg-paper data-[state=open]:shadow-soft data-[state=open]:ring-border"
              >
                <AccordionPrimitive.Header>
                  <AccordionPrimitive.Trigger className="flex w-full cursor-pointer items-center justify-between gap-6 px-6 py-5 text-left md:px-8 md:py-6">
                    <span className="font-display text-lg leading-snug font-semibold tracking-tight text-forest md:text-[1.35rem]">
                      {f.q}
                    </span>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-paper text-forest ring-1 ring-border transition-[transform,background-color,color] duration-500 group-data-[state=open]:rotate-45 group-data-[state=open]:bg-leaf group-data-[state=open]:text-on-dark group-data-[state=open]:ring-leaf">
                      <Plus className="h-4 w-4" />
                    </span>
                  </AccordionPrimitive.Trigger>
                </AccordionPrimitive.Header>
                <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                  <p className="max-w-3xl px-6 pb-7 text-[1.02rem] leading-relaxed text-ink-soft md:px-8">
                    {f.a}
                  </p>
                </AccordionPrimitive.Content>
              </AccordionPrimitive.Item>
            ))}
          </AccordionPrimitive.Root>

          <div className="mt-8 flex flex-col items-start justify-between gap-6 rounded-[1.75rem] bg-forest px-6 py-6 text-on-dark md:flex-row md:items-center md:px-8">
            <div>
              <p className="font-display text-xl font-semibold tracking-tight">
                Une autre question ?
              </p>
              <p className="mt-1 text-[0.95rem] text-on-dark-soft">
                Notre équipe vous répond rapidement.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              <a
                href={PHONE_TEL}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-on-dark/10 px-4 transition-colors hover:bg-on-dark/20"
              >
                <Phone className="h-4 w-4 text-sun" /> {PHONE_DISPLAY}
              </a>
              <a
                href={`mailto:${EMAIL}`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-on-dark/10 px-4 transition-colors hover:bg-on-dark/20"
              >
                <Mail className="h-4 w-4 text-sun" /> {EMAIL}
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-sun px-4 text-sun-foreground transition-transform hover:-translate-y-0.5"
              >
                WhatsApp
                <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:rotate-45" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
