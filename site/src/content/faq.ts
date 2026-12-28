/** Questions fréquentes de l'accueil (affichées sur la page et décrites à Google), en deux langues. */
import { LOCATION } from "@/components/landing/shared";
import { bi, pick, type Locale, type Tx } from "@/i18n";

export const FAQS: { q: Tx; a: Tx }[] = [
  {
    q: bi("Qu'est-ce que PEST AI ?", "What is PEST AI?"),
    a: bi(
      "PEST AI OS est le registre et le suivi numériques des organisations agricoles. Les agents enregistrent producteurs et parcelles au champ ; la coopérative pilote sa campagne ; l'ONG suit son programme et produit ses rapports bailleurs, à partir des mêmes données.",
      "PEST AI OS is the digital registry and monitoring system for agricultural organisations. Field agents register farmers and their plots on site; the cooperative manages its season; the NGO follows its programme and produces its donor reports, all from the same data.",
    ),
  },
  {
    q: bi(
      "En quoi PEST AI OS est-il différent d'un logiciel agricole classique ?",
      "How is PEST AI OS different from ordinary farm software?",
    ),
    a: bi(
      "Une même donnée, saisie une fois au champ, sert à trois métiers : l'agent, la coopérative et l'ONG ou l'institution. Chaque parcelle a un identifiant permanent (AgroID), et les indicateurs des programmes se calculent à partir du terrain, sans enquête supplémentaire.",
      "Data entered once in the field serves three jobs: the field agent, the cooperative and the NGO or institution. Every plot has a permanent identifier (AgroID), and programme indicators are calculated from field data, with no extra survey.",
    ),
  },
  {
    q: bi("Comment fonctionne AgroID ?", "How does AgroID work?"),
    a: bi(
      "Quand un agent enregistre une parcelle, elle reçoit un identifiant unique et permanent. Son contour est relevé au GPS et contrôlé, son exploitant est enregistré, puis ses cycles de culture, visites et récoltes s'y rattachent au fil des campagnes.",
      "When an agent registers a plot, it receives a unique, permanent identifier. Its boundary is recorded by GPS and checked, its farmer is registered, and its crop cycles, visits and harvests are then linked to it season after season.",
    ),
  },
  {
    q: bi(
      "PEST AI fonctionne-t-il sans connexion Internet ?",
      "Does PEST AI work without an Internet connection?",
    ),
    a: bi(
      "L'application terrain, oui : l'agent peut enregistrer des parcelles hors réseau, et ses saisies partent à la synchronisation dès que le réseau revient. Le Web OS de la coopérative et de l'ONG s'utilise en ligne.",
      "The field app does: agents can register plots with no network, and their entries sync as soon as the connection returns. The Web OS used by cooperatives and NGOs works online.",
    ),
  },
  {
    q: bi("Les producteurs reçoivent-ils des conseils ?", "Do farmers receive advice?"),
    a: bi(
      "Oui, par SMS, quand ils l'ont accepté, et par leur agent lors des visites. Les conseils vocaux en langues locales (Fary TTS) et les stations de mesure au champ (AgroShield) sont en préparation.",
      "Yes, by SMS when they have agreed to it, and through their agent during visits. Voice advice in local languages (Fary TTS) and in-field measuring stations (AgroShield) are in preparation.",
    ),
  },
  {
    q: bi(
      "Comment les données des producteurs sont-elles protégées ?",
      "How is farmers' data protected?",
    ),
    a: bi(
      "Chaque personne ne voit que ce que son rôle autorise. Les ONG et les institutions voient des chiffres agrégés par coopérative, et tout chiffre portant sur moins de 5 personnes est masqué. Aucune donnée agricole n'est vendue ni cédée à des tiers à des fins publicitaires.",
      "Each person only sees what their role allows. NGOs and institutions see figures aggregated by cooperative, and any figure covering fewer than 5 people is hidden. No agricultural data is ever sold or passed to third parties for advertising.",
    ),
  },
  {
    q: bi(
      "Les banques et les assureurs voient-ils les données des producteurs ?",
      "Can banks and insurers see farmers' data?",
    ),
    a: bi(
      "Seulement avec l'accord du producteur, pour une demande précise. Le score SFA leur explique, facteur par facteur, ce qui rend un producteur fiable ; la décision de crédit ou d'indemnisation reste la leur.",
      "Only with the farmer's consent, for a specific request. The SFA score explains to them, factor by factor, what makes a farmer reliable; the lending or claims decision remains theirs.",
    ),
  },
  {
    q: bi(
      "Comment déployer PEST AI dans ma coopérative ou mon programme ?",
      "How do I roll out PEST AI in my cooperative or programme?",
    ),
    a: bi(
      "Par un pilote sur une campagne : cadrage, enrôlement des producteurs et de leurs parcelles, suivi de la campagne, puis bilan. Contactez-nous pour le préparer ensemble.",
      "Through a one-season pilot: scoping, enrolment of farmers and their plots, season monitoring, then a review. Contact us to prepare it together.",
    ),
  },
  {
    q: bi("Qui porte PEST AI et où êtes-vous basés ?", "Who runs PEST AI and where are you based?"),
    a: bi(
      `PEST AI est développé et opéré par PEST AI SAS, société sénégalaise spécialisée dans les données et l'intelligence artificielle agricoles. Nos équipes sont basées à ${LOCATION}.`,
      `PEST AI is developed and operated by PEST AI SAS, a Senegalese company specialising in agricultural data and artificial intelligence. Our team is based in ${LOCATION}.`,
    ),
  },
];

export const faqsFor = (locale: Locale) =>
  FAQS.map((f) => ({ q: pick(f.q, locale), a: pick(f.a, locale) }));
