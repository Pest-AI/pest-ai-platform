import {
  ArrowRight,
  ClipboardCheck,
  FileBarChart,
  Fingerprint,
  MapPin,
  Microscope,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import terrain from "@/assets/site/apropos_terrain.jpg.asset.json";
import thierno from "@/assets/site/team_thierno.jpg.asset.json";
import dethie from "@/assets/site/team_dethie.jpg.asset.json";
import ibrahima from "@/assets/site/team_ibrahima.jpg.asset.json";
import { COMPANY } from "@/content/legal";
import { PARTNERS } from "@/content/partners";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { LinkedinIcon } from "@/components/landing/SocialIcons";
import { useDict, useI18n } from "@/i18n";

const ABOUT_EN: Record<string, string> = {
  "À propos de PEST AI": "About PEST AI",
  "Une entreprise sénégalaise d'intelligence agricole.":
    "A Senegalese agricultural intelligence company.",
  "Basée à Saint-Louis, PEST AI développe PEST AI OS, la plateforme qui permet aux organisations agricoles de suivre leurs producteurs et leurs parcelles, de la campagne jusqu'à la récolte.":
    "Based in Saint-Louis, PEST AI develops PEST AI OS, the platform that lets agricultural organisations track their farmers and plots, from the start of the season to the harvest.",
  "Un producteur et un membre de l'équipe PEST AI au champ, dans la vallée du fleuve Sénégal":
    "A farmer and a member of the PEST AI team in the field, in the Senegal River Valley",
  "Raison sociale": "Company name",
  Forme: "Legal form",
  "Société par actions simplifiée": "Simplified joint-stock company (SAS)",
  Siège: "Registered office",
  "Cité Vauvert, Saint-Louis, Sénégal": "Cité Vauvert, Saint-Louis, Senegal",
  Contact: "Contact",
  "Qui nous sommes": "Who we are",
  "Des données agricoles fiables, relevées sur le terrain.":
    "Reliable agricultural data, collected in the field.",
  "PEST AI travaille avec les coopératives, les ONG, les agro-industriels et les financeurs. Nos agents enregistrent les producteurs et leurs parcelles au champ ; nos agronomes valident les diagnostics et les conseils ; chaque organisation suit ses campagnes et rend compte à partir des mêmes données.":
    "PEST AI works with cooperatives, NGOs, agribusinesses and lenders. Our agents register farmers and their plots in the field; our agronomists validate diagnoses and advice; each organisation tracks its seasons and reports from the same data.",
  "Nous avons commencé dans la vallée du fleuve Sénégal, avec les producteurs et les coopératives de la région de Saint-Louis.":
    "We started in the Senegal River Valley, with the farmers and cooperatives of the Saint-Louis region.",
  "Fiche d'identité": "Company details",
  "Le terrain d'abord": "The field first",
  "Chaque donnée est relevée au champ par un agent, sur la parcelle et avec le producteur.":
    "Every piece of data is collected in the field by an agent, on the plot and with the farmer.",
  "La validation par des agronomes": "Validation by agronomists",
  "Aucun diagnostic ni conseil n'arrive au producteur sans avoir été vérifié par un agronome.":
    "No diagnosis or advice reaches a farmer without being checked by an agronomist.",
  "Des données protégées": "Protected data",
  "Les données appartiennent aux producteurs et à leurs organisations. Elles ne sont jamais vendues.":
    "The data belongs to farmers and their organisations. It is never sold.",
  "Notre mission": "Our mission",
  "Donner aux producteurs, et aux organisations qui les accompagnent, une information agricole fiable et vérifiée sur le terrain.":
    "To give farmers, and the organisations that support them, reliable agricultural information verified in the field.",
  Enregistrer: "Record",
  "Les producteurs et leurs parcelles, chacune avec un identifiant permanent (AgroID) et un contour relevé au GPS, même sans réseau.":
    "Farmers and their plots, each with a permanent identifier (AgroID) and a GPS-mapped boundary, even without a network.",
  Suivre: "Track",
  "Les campagnes de la coopérative, étape par étape, des semis jusqu'à la récolte.":
    "The cooperative's seasons, step by step, from sowing to harvest.",
  Diagnostiquer: "Diagnose",
  "Les maladies et ravageurs à partir d'une photo, avec une réponse validée par un agronome.":
    "Diseases and pests from a photo, with an answer validated by an agronomist.",
  "Rendre compte": "Report",
  "Des indicateurs et des rapports bailleurs en PDF et Excel, avec des chiffres agrégés qui protègent les personnes.":
    "Indicators and donor reports in PDF and Excel, with aggregated figures that protect individuals.",
  "Ce que nous faisons": "What we do",
  "Une plateforme, quatre métiers.": "One platform, four jobs.",
  "Découvrir PEST AI OS": "Discover PEST AI OS",
  "Cofondateur, directeur général": "Co-founder, Chief Executive Officer",
  "Ingénieur en intelligence artificielle. Conduit la stratégie de PEST AI et le développement de la plateforme.":
    "Artificial intelligence engineer. Leads PEST AI's strategy and the development of the platform.",
  "Cofondateur, agronome en chef": "Co-founder, Chief Agronomist",
  "Agronome. Responsable de la validation scientifique des diagnostics, des conseils et des itinéraires techniques.":
    "Agronomist. Responsible for the scientific validation of diagnoses, advice and crop plans.",
  "Cofondateur, responsable des opérations terrain": "Co-founder, Head of Field Operations",
  "Pilote le déploiement auprès des coopératives et l'accompagnement des agents et des producteurs.":
    "Leads deployment with cooperatives and support for field agents and farmers.",
  "L'équipe": "The team",
  "Des ingénieurs et des agronomes sénégalais.": "Senegalese engineers and agronomists.",
  "Ils nous accompagnent": "Our partners",
  "Partenaires, programmes d'accompagnement et prix.": "Partners, support programmes and awards.",
  "sur LinkedIn": "on LinkedIn",
  "Portrait de": "Portrait of",
};

/**
 * Page À propos, version institutionnelle : qui nous sommes, mission, activités, approche,
 * équipe, partenaires. Uniquement ce qui existe aujourd'hui dans PEST AI OS.
 */

export function AboutHero() {
  const L = useDict(ABOUT_EN);
  return (
    <section id="top" className="relative isolate overflow-hidden bg-forest-deep text-on-dark">
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[40rem] bg-hero-glow md:h-[46rem]"
      />
      <div className="mx-auto max-w-[88rem] px-5 pt-36 pb-16 md:px-10 md:pt-44 md:pb-20">
        <div className="mx-auto max-w-4xl text-center">
          <p className="animate-rise text-sm font-medium text-sun">{L("À propos de PEST AI")}</p>
          <h1
            className="mt-6 animate-rise text-[2.5rem] leading-[1.04] md:text-6xl lg:text-[4.2rem]"
            style={{ animationDelay: "100ms" }}
          >
            {L("Une entreprise sénégalaise d'intelligence agricole.")}
          </h1>
          <p
            className="mx-auto mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "200ms" }}
          >
            {L(
              "Basée à Saint-Louis, PEST AI développe PEST AI OS, la plateforme qui permet aux organisations agricoles de suivre leurs producteurs et leurs parcelles, de la campagne jusqu'à la récolte.",
            )}
          </p>
        </div>
        <div
          role="img"
          aria-label={L(
            "Un producteur et un membre de l'équipe PEST AI au champ, dans la vallée du fleuve Sénégal",
          )}
          className="mt-14 aspect-[16/7] w-full animate-rise rounded-[1.75rem] bg-cover bg-center md:mt-16 md:aspect-[16/6]"
          style={{ backgroundImage: `url(${terrain.url})`, animationDelay: "300ms" }}
        />
      </div>
    </section>
  );
}

const IDENTITY: Array<[string, string]> = [
  ["Raison sociale", COMPANY.name],
  ["Forme", COMPANY.form],
  ["Siège", COMPANY.address],
  ["RCCM", COMPANY.rccm],
  ["NINEA", COMPANY.ninea],
  ["Contact", `${COMPANY.phone} · ${COMPANY.email}`],
];

export function AboutWho() {
  const L = useDict(ABOUT_EN);
  return (
    <section id="qui-sommes-nous" className="scroll-mt-16 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto grid max-w-[88rem] gap-12 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
        <Reveal>
          <Eyebrow>{L("Qui nous sommes")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.08] md:text-5xl">
            {L("Des données agricoles fiables, relevées sur le terrain.")}
          </h2>
          <div className="mt-8 space-y-5 text-lg leading-relaxed text-ink-soft">
            <p>
              {L(
                "PEST AI travaille avec les coopératives, les ONG, les agro-industriels et les financeurs. Nos agents enregistrent les producteurs et leurs parcelles au champ ; nos agronomes valident les diagnostics et les conseils ; chaque organisation suit ses campagnes et rend compte à partir des mêmes données.",
              )}
            </p>
            <p>
              {L(
                "Nous avons commencé dans la vallée du fleuve Sénégal, avec les producteurs et les coopératives de la région de Saint-Louis.",
              )}
            </p>
          </div>
        </Reveal>
        <Reveal delay={120}>
          <div className="rounded-[1.75rem] bg-mist p-7 ring-1 ring-border md:p-9">
            <p className="text-sm font-semibold text-forest">{L("Fiche d'identité")}</p>
            <dl className="mt-6 divide-y divide-border">
              {IDENTITY.map(([k, v]) => (
                <div key={k} className="grid gap-1 py-3.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="text-sm text-ink-soft">{L(k)}</dt>
                  <dd className="font-medium text-foreground">{L(v)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const APPROACH = [
  {
    icon: MapPin,
    title: "Le terrain d'abord",
    text: "Chaque donnée est relevée au champ par un agent, sur la parcelle et avec le producteur.",
  },
  {
    icon: Microscope,
    title: "La validation par des agronomes",
    text: "Aucun diagnostic ni conseil n'arrive au producteur sans avoir été vérifié par un agronome.",
  },
  {
    icon: ShieldCheck,
    title: "Des données protégées",
    text: "Les données appartiennent aux producteurs et à leurs organisations. Elles ne sont jamais vendues.",
  },
];

export function AboutMission() {
  const L = useDict(ABOUT_EN);
  return (
    <section id="mission" className="scroll-mt-16 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-4xl text-center">
          <Eyebrow className="justify-center">{L("Notre mission")}</Eyebrow>
          <p className="mt-6 font-display text-3xl leading-[1.2] text-forest md:text-[2.75rem]">
            {L(
              "Donner aux producteurs, et aux organisations qui les accompagnent, une information agricole fiable et vérifiée sur le terrain.",
            )}
          </p>
        </Reveal>
        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {APPROACH.map((a, i) => (
            <Reveal
              key={a.title}
              delay={i * 90}
              className="rounded-[1.5rem] bg-paper p-7 ring-1 ring-border"
            >
              <a.icon className="size-6 text-leaf" aria-hidden />
              <h3 className="mt-6 text-xl font-semibold">{L(a.title)}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{L(a.text)}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const ACTIVITIES = [
  {
    icon: Fingerprint,
    title: "Enregistrer",
    text: "Les producteurs et leurs parcelles, chacune avec un identifiant permanent (AgroID) et un contour relevé au GPS, même sans réseau.",
  },
  {
    icon: Sprout,
    title: "Suivre",
    text: "Les campagnes de la coopérative, étape par étape, des semis jusqu'à la récolte.",
  },
  {
    icon: ClipboardCheck,
    title: "Diagnostiquer",
    text: "Les maladies et ravageurs à partir d'une photo, avec une réponse validée par un agronome.",
  },
  {
    icon: FileBarChart,
    title: "Rendre compte",
    text: "Des indicateurs et des rapports bailleurs en PDF et Excel, avec des chiffres agrégés qui protègent les personnes.",
  },
];

export function AboutActivities() {
  const L = useDict(ABOUT_EN);
  const { lp } = useI18n();
  return (
    <section id="activites" className="scroll-mt-16 bg-paper px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="flex flex-col items-center gap-6 text-center">
          <div className="mx-auto max-w-3xl">
            <Eyebrow className="justify-center">{L("Ce que nous faisons")}</Eyebrow>
            <h2 className="mt-5 text-4xl leading-[1.08] md:text-5xl">
              {L("Une plateforme, quatre métiers.")}
            </h2>
          </div>
          <a
            href={lp("/produit")}
            className="inline-flex items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline"
          >
            {L("Découvrir PEST AI OS")} <ArrowRight className="size-4" aria-hidden />
          </a>
        </Reveal>
        <div className="mt-12 grid border-y border-border md:grid-cols-2 lg:grid-cols-4">
          {ACTIVITIES.map((a, i) => (
            <Reveal
              key={a.title}
              delay={i * 80}
              className="border-border py-8 md:px-7 md:[&:nth-child(2n)]:border-l lg:border-l lg:first:border-l-0 lg:first:pl-0"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-forest text-sun">
                <a.icon className="size-5" aria-hidden />
              </span>
              <h3 className="mt-6 text-xl font-semibold">{L(a.title)}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{L(a.text)}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

const TEAM = [
  {
    name: "Thierno Bocar DIENG",
    photo: thierno.url,
    role: "Cofondateur, directeur général",
    bio: "Ingénieur en intelligence artificielle. Conduit la stratégie de PEST AI et le développement de la plateforme.",
    linkedin: "https://www.linkedin.com/in/thiernobocardieng",
  },
  {
    name: "Déthié GUEYE",
    photo: dethie.url,
    role: "Cofondateur, agronome en chef",
    bio: "Agronome. Responsable de la validation scientifique des diagnostics, des conseils et des itinéraires techniques.",
    linkedin: "https://www.linkedin.com/in/d%C3%A9thi%C3%A9-gueye123",
  },
  {
    name: "Ibrahima Babacar FALL",
    photo: ibrahima.url,
    role: "Cofondateur, responsable des opérations terrain",
    bio: "Pilote le déploiement auprès des coopératives et l'accompagnement des agents et des producteurs.",
    linkedin: "https://www.linkedin.com/in/ibrahima-babacar-fall-4094b5181",
  },
];

export function AboutTeam() {
  const L = useDict(ABOUT_EN);
  return (
    <section id="equipe" className="scroll-mt-16 bg-mist px-5 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{L("L'équipe")}</Eyebrow>
          <h2 className="mt-5 text-4xl leading-[1.08] md:text-5xl">
            {L("Des ingénieurs et des agronomes sénégalais.")}
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {TEAM.map((m, i) => (
            <Reveal
              key={m.name}
              delay={i * 90}
              className="flex flex-col rounded-[1.5rem] bg-paper p-4 pb-7 ring-1 ring-border md:p-5 md:pb-8"
            >
              <img
                src={m.photo}
                alt={`${L("Portrait de")} ${m.name}`}
                loading="lazy"
                width={800}
                height={1000}
                className="aspect-[4/5] w-full rounded-[1.1rem] object-cover object-top"
              />
              <div className="mt-6 flex items-start justify-between gap-4 px-1">
                <div>
                  <h3 className="text-xl font-semibold">{m.name}</h3>
                  <p className="mt-1 text-sm font-medium text-leaf">{L(m.role)}</p>
                </div>
                <a
                  href={m.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${m.name} ${L("sur LinkedIn")}`}
                  className="grid size-10 shrink-0 place-items-center rounded-full ring-1 ring-border transition hover:bg-mist"
                >
                  <LinkedinIcon className="size-4 text-forest" />
                </a>
              </div>
              <p className="mt-4 px-1 leading-relaxed text-ink-soft">{L(m.bio)}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AboutPartners() {
  const L = useDict(ABOUT_EN);
  return (
    <section id="partenaires" className="scroll-mt-16 bg-paper px-5 py-20 md:px-10 md:py-24">
      <div className="mx-auto max-w-[88rem]">
        <Reveal className="mx-auto max-w-3xl text-center">
          <Eyebrow className="justify-center">{L("Ils nous accompagnent")}</Eyebrow>
          <h2 className="mt-5 text-3xl leading-[1.1] md:text-4xl">
            {L("Partenaires, programmes d'accompagnement et prix.")}
          </h2>
        </Reveal>
        <ul className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] bg-border ring-1 ring-border sm:grid-cols-3 lg:grid-cols-6">
          {PARTNERS.map((p) => (
            <li key={p.name} className="grid h-28 place-items-center bg-paper px-4 sm:px-6">
              <img
                src={p.src}
                alt={p.name}
                loading="lazy"
                className={`max-h-10 w-auto object-contain opacity-80 mix-blend-multiply grayscale ${p.wide ? "max-w-full sm:max-w-[11rem]" : "max-w-[7.5rem]"}`}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
