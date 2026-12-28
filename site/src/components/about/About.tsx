import { ArrowRight } from "lucide-react";
import terrain from "@/assets/site/apropos_terrain.jpg.asset.json";
import thierno from "@/assets/site/team_thierno.jpg.asset.json";
import dethie from "@/assets/site/team_dethie.jpg.asset.json";
import ibrahima from "@/assets/site/team_ibrahima.jpg.asset.json";
import { COMPANY } from "@/content/legal";
import { PARTNERS } from "@/content/partners";
import type { ReactNode } from "react";
import { Eyebrow, Reveal } from "@/components/landing/shared";
import { LinkedinIcon } from "@/components/landing/SocialIcons";
import { useDict, useI18n } from "@/i18n";

const ABOUT_EN: Record<string, string> = {
  "À propos de PEST AI": "About PEST AI",
  "Une identité numérique pour chaque parcelle agricole africaine.":
    "A digital identity for every farm plot in Africa.",
  "PEST AI construit une infrastructure de données agricoles bâtie sur nos données, nos langues et nos réalités. Chaque parcelle y devient une identité unique, traçable et finançable, et la donnée du terrain, une valeur pour les producteurs et pour ceux qui les accompagnent.":
    "PEST AI is building an agricultural data infrastructure grounded in our data, our languages and our realities. Every plot becomes a unique, traceable and financeable identity, and field data becomes value for farmers and for those who support them.",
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
  "Pourquoi nous existons": "Why we exist",
  "Une information agricole encore trop fragile.":
    "Agricultural information that is still too fragile.",
  "PEST AI est une société sénégalaise basée à Saint-Louis. Elle développe PEST AI OS, une plateforme qui permet aux coopératives, aux ONG, aux agro-industriels, aux institutions et aux financeurs de suivre les producteurs qu'ils accompagnent et les parcelles qu'ils cultivent.":
    "PEST AI is a Senegalese company based in Saint-Louis. It develops PEST AI OS, a platform that lets cooperatives, NGOs, agribusinesses, institutions and lenders follow the farmers they support and the plots they farm.",
  "L'équipe réunit des ingénieurs et des agronomes. Elle travaille au plus près des producteurs, dans la vallée du fleuve Sénégal, où nous avons commencé avec les coopératives de la région de Saint-Louis.":
    "The team brings together engineers and agronomists. It works close to farmers in the Senegal River Valley, where we started with the cooperatives of the Saint-Louis region.",
  "Dans beaucoup d'organisations agricoles, l'information circule encore sur papier, par téléphone ou dans des tableaux tenus à la main. Les surfaces sont estimées, les maladies sont décrites de mémoire, et le bilan d'une campagne est reconstitué après coup.":
    "In many agricultural organisations, information still travels on paper, by phone or in hand-kept spreadsheets. Areas are estimated, diseases are described from memory, and a season's results are pieced together afterwards.",
  "Cette fragilité a un coût. Le producteur reçoit un conseil tardif ou mal adapté. La coopérative pilote sans visibilité. Le bailleur et le financeur ne peuvent pas vérifier ce qu'ils soutiennent. Et le producteur, faute d'historique, reste difficile à financer.":
    "This fragility has a cost. Farmers get late or ill-suited advice. Cooperatives manage without visibility. Donors and lenders cannot check what they support. And farmers, with no track record, remain hard to finance.",
  "Tout commence sur la parcelle.": "It all starts with the plot.",
  "Un agent l'enregistre au champ avec le producteur, relève son contour au GPS, même sans réseau, et lui attribue un identifiant permanent : l'AgroID.":
    "An agent registers it in the field with the farmer, maps its boundary by GPS, even without a network, and gives it a permanent identifier: the AgroID.",
  "Au fil de la campagne, la coopérative suit chaque étape, des semis à la récolte. Quand une culture est malade, une photo suffit : l'intelligence artificielle propose un diagnostic, et un agronome le valide avant que le conseil n'arrive au producteur.":
    "Throughout the season, the cooperative follows each step, from sowing to harvest. When a crop is sick, a photo is enough: artificial intelligence suggests a diagnosis, and an agronomist validates it before the advice reaches the farmer.",
  "Les mêmes données servent ensuite à rendre compte : indicateurs de programme, rapports aux bailleurs en PDF et en Excel, et un historique de parcelle qui aide le producteur à accéder au financement.":
    "The same data is then used for reporting: programme indicators, donor reports in PDF and Excel, and a plot history that helps farmers access finance.",
  "Nos engagements": "Our commitments",
  "Trois règles que nous ne négocions pas.": "Three rules we do not compromise on.",
  "Le terrain d'abord.": "The field first.",
  "La validation humaine.": "Human validation.",
  "Des données protégées.": "Protected data.",
  "Les données appartiennent aux producteurs et à leurs organisations. Elles ne sont jamais vendues, et chaque partenaire ne voit que ce qu'il est autorisé à voir.":
    "The data belongs to farmers and their organisations. It is never sold, and each partner only sees what it is allowed to see.",
  "PEST AI a été fondée par trois associés aux parcours complémentaires : l'intelligence artificielle, l'agronomie et les opérations de terrain.":
    "PEST AI was founded by three partners with complementary backgrounds: artificial intelligence, agronomy and field operations.",
  "Les programmes d'accompagnement, les partenaires et les prix qui soutiennent notre travail.":
    "The support programmes, partners and awards behind our work.",
  "Informations légales": "Legal information",
  "société par actions simplifiée immatriculée au RCCM sous le numéro":
    "simplified joint-stock company registered under RCCM number",
  siège: "registered office",
};

/**
 * Page À propos, version éditoriale : un récit court, en colonne de lecture, sans cartes.
 * Qui nous sommes, pourquoi, ce que nous faisons, nos engagements, l'équipe, les partenaires.
 * Uniquement ce qui existe aujourd'hui dans PEST AI OS.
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
            {L("Une identité numérique pour chaque parcelle agricole africaine.")}
          </h1>
          <p
            className="mx-auto mt-7 max-w-2xl animate-rise text-lg leading-relaxed text-on-dark-soft md:text-xl"
            style={{ animationDelay: "200ms" }}
          >
            {L(
              "PEST AI construit une infrastructure de données agricoles bâtie sur nos données, nos langues et nos réalités. Chaque parcelle y devient une identité unique, traçable et finançable, et la donnée du terrain, une valeur pour les producteurs et pour ceux qui les accompagnent.",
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

/** Une section du récit : titre centré, texte en colonne de lecture. */
function Chapter({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-16 px-5 py-16 md:px-10 md:py-20">
      <Reveal className="mx-auto max-w-[42rem]">
        <Eyebrow className="justify-center">{eyebrow}</Eyebrow>
        <h2 className="mt-5 text-center text-3xl leading-[1.12] md:text-[2.6rem]">{title}</h2>
        <div className="mt-8 space-y-5 text-[1.1rem] leading-[1.75] text-ink-soft md:text-[1.15rem]">
          {children}
        </div>
      </Reveal>
    </section>
  );
}

/** Le récit : qui nous sommes, pourquoi nous existons. */
export function AboutStory() {
  const L = useDict(ABOUT_EN);
  return (
    <div className="bg-paper">
      <Chapter
        id="qui-sommes-nous"
        eyebrow={L("Qui nous sommes")}
        title={L("Des données agricoles fiables, relevées sur le terrain.")}
      >
        <p>
          {L(
            "PEST AI est une société sénégalaise basée à Saint-Louis. Elle développe PEST AI OS, une plateforme qui permet aux coopératives, aux ONG, aux agro-industriels, aux institutions et aux financeurs de suivre les producteurs qu'ils accompagnent et les parcelles qu'ils cultivent.",
          )}
        </p>
        <p>
          {L(
            "L'équipe réunit des ingénieurs et des agronomes. Elle travaille au plus près des producteurs, dans la vallée du fleuve Sénégal, où nous avons commencé avec les coopératives de la région de Saint-Louis.",
          )}
        </p>
      </Chapter>
      <div className="mx-auto h-px max-w-[42rem] bg-border" />
      <Chapter
        id="pourquoi"
        eyebrow={L("Pourquoi nous existons")}
        title={L("Une information agricole encore trop fragile.")}
      >
        <p>
          {L(
            "Dans beaucoup d'organisations agricoles, l'information circule encore sur papier, par téléphone ou dans des tableaux tenus à la main. Les surfaces sont estimées, les maladies sont décrites de mémoire, et le bilan d'une campagne est reconstitué après coup.",
          )}
        </p>
        <p>
          {L(
            "Cette fragilité a un coût. Le producteur reçoit un conseil tardif ou mal adapté. La coopérative pilote sans visibilité. Le bailleur et le financeur ne peuvent pas vérifier ce qu'ils soutiennent. Et le producteur, faute d'historique, reste difficile à financer.",
          )}
        </p>
      </Chapter>
    </div>
  );
}

/** La mission, en citation. */
export function AboutMission() {
  const L = useDict(ABOUT_EN);
  return (
    <section
      id="mission"
      className="scroll-mt-16 bg-forest-deep px-5 py-20 text-on-dark md:px-10 md:py-24"
    >
      <Reveal className="mx-auto max-w-4xl text-center">
        <Eyebrow tone="light" className="justify-center">
          {L("Notre mission")}
        </Eyebrow>
        <p className="mt-7 font-display text-3xl leading-[1.25] md:text-[2.6rem]">
          {L(
            "Donner aux producteurs, et aux organisations qui les accompagnent, une information agricole fiable et vérifiée sur le terrain.",
          )}
        </p>
      </Reveal>
    </section>
  );
}

const COMMITMENTS: [string, string][] = [
  [
    "Le terrain d'abord.",
    "Chaque donnée est relevée au champ par un agent, sur la parcelle et avec le producteur.",
  ],
  [
    "La validation humaine.",
    "Aucun diagnostic ni conseil n'arrive au producteur sans avoir été vérifié par un agronome.",
  ],
  [
    "Des données protégées.",
    "Les données appartiennent aux producteurs et à leurs organisations. Elles ne sont jamais vendues, et chaque partenaire ne voit que ce qu'il est autorisé à voir.",
  ],
];

/** Ce que nous faisons, puis nos engagements. */
export function AboutWork() {
  const L = useDict(ABOUT_EN);
  const { lp } = useI18n();
  return (
    <div className="bg-paper">
      <Chapter
        id="activites"
        eyebrow={L("Ce que nous faisons")}
        title={L("Tout commence sur la parcelle.")}
      >
        <p>
          {L(
            "Un agent l'enregistre au champ avec le producteur, relève son contour au GPS, même sans réseau, et lui attribue un identifiant permanent : l'AgroID.",
          )}
        </p>
        <p>
          {L(
            "Au fil de la campagne, la coopérative suit chaque étape, des semis à la récolte. Quand une culture est malade, une photo suffit : l'intelligence artificielle propose un diagnostic, et un agronome le valide avant que le conseil n'arrive au producteur.",
          )}
        </p>
        <p>
          {L(
            "Les mêmes données servent ensuite à rendre compte : indicateurs de programme, rapports aux bailleurs en PDF et en Excel, et un historique de parcelle qui aide le producteur à accéder au financement.",
          )}
        </p>
        <p className="pt-1 text-center">
          <a
            href={lp("/produit")}
            className="inline-flex items-center gap-2 font-semibold text-forest underline-offset-4 hover:underline"
          >
            {L("Découvrir PEST AI OS")} <ArrowRight className="size-4" aria-hidden />
          </a>
        </p>
      </Chapter>
      <div className="mx-auto h-px max-w-[42rem] bg-border" />
      <Chapter
        id="engagements"
        eyebrow={L("Nos engagements")}
        title={L("Trois règles que nous ne négocions pas.")}
      >
        {COMMITMENTS.map(([lead, text]) => (
          <p key={lead}>
            <strong className="font-semibold text-foreground">{L(lead)}</strong> {L(text)}
          </p>
        ))}
      </Chapter>
    </div>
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
    <section id="equipe" className="scroll-mt-16 bg-mist px-5 py-20 md:px-10 md:py-24">
      <div className="mx-auto max-w-[72rem]">
        <Reveal className="mx-auto max-w-[42rem] text-center">
          <Eyebrow className="justify-center">{L("L'équipe")}</Eyebrow>
          <h2 className="mt-5 text-3xl leading-[1.12] md:text-[2.6rem]">
            {L("Des ingénieurs et des agronomes sénégalais.")}
          </h2>
          <p className="mt-6 text-[1.1rem] leading-[1.75] text-ink-soft">
            {L(
              "PEST AI a été fondée par trois associés aux parcours complémentaires : l'intelligence artificielle, l'agronomie et les opérations de terrain.",
            )}
          </p>
        </Reveal>
        <div className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          {TEAM.map((m, i) => (
            <Reveal key={m.name} delay={i * 90} className="text-center">
              <img
                src={m.photo}
                alt={`${L("Portrait de")} ${m.name}`}
                loading="lazy"
                width={800}
                height={1000}
                className="mx-auto aspect-[4/5] w-full max-w-[18rem] rounded-[1.25rem] object-cover object-top"
              />
              <h3 className="mt-6 text-xl font-semibold">{m.name}</h3>
              <p className="mt-1 text-sm font-medium text-leaf">{L(m.role)}</p>
              <p className="mx-auto mt-3 max-w-[18rem] leading-relaxed text-ink-soft">{L(m.bio)}</p>
              <a
                href={m.linkedin}
                target="_blank"
                rel="noreferrer"
                aria-label={`${m.name} ${L("sur LinkedIn")}`}
                className="mt-4 inline-grid size-9 place-items-center rounded-full text-forest ring-1 ring-border transition hover:bg-paper"
              >
                <LinkedinIcon className="size-4" />
              </a>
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
      <div className="mx-auto max-w-[72rem]">
        <Reveal className="mx-auto max-w-[42rem] text-center">
          <Eyebrow className="justify-center">{L("Ils nous accompagnent")}</Eyebrow>
          <p className="mt-5 text-[1.1rem] leading-[1.75] text-ink-soft">
            {L(
              "Les programmes d'accompagnement, les partenaires et les prix qui soutiennent notre travail.",
            )}
          </p>
        </Reveal>
        <ul className="mt-12 flex flex-wrap items-center justify-center gap-x-12 gap-y-10">
          {PARTNERS.map((p) => (
            <li key={p.name}>
              <img
                src={p.src}
                alt={p.name}
                loading="lazy"
                className={`max-h-10 w-auto object-contain opacity-75 mix-blend-multiply grayscale ${p.wide ? "max-w-[11rem]" : "max-w-[7rem]"}`}
              />
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-16 max-w-[42rem] border-t border-border pt-6 text-center text-sm leading-relaxed text-ink-soft">
          <span className="font-semibold text-foreground">{L("Informations légales")}</span> ·{" "}
          {COMPANY.name}, {L("société par actions simplifiée immatriculée au RCCM sous le numéro")}{" "}
          {COMPANY.rccm}, NINEA {COMPANY.ninea} · {L("siège")} : {L(COMPANY.address)} ·{" "}
          {COMPANY.phone} · {COMPANY.email}
        </p>
      </div>
    </section>
  );
}
