/** Questions fréquentes de l'accueil (affichées sur la page et décrites à Google). */
import { LOCATION } from "@/components/landing/shared";
export const FAQS: { q: string; a: string }[] = [
  {
    q: "Qu'est-ce que PEST AI ?",
    a: "PEST AI OS est le registre et le suivi numériques des organisations agricoles. Les agents enregistrent producteurs et parcelles au champ ; la coopérative pilote sa campagne ; l'ONG suit son programme et produit ses rapports bailleurs, à partir des mêmes données.",
  },
  {
    q: "En quoi PEST AI OS est-il différent d'un logiciel agricole classique ?",
    a: "Une même donnée, saisie une fois au champ, sert à trois métiers : l'agent, la coopérative et l'ONG ou l'institution. Chaque parcelle a un identifiant permanent (AgroID), et les indicateurs des programmes se calculent à partir du terrain, sans enquête supplémentaire.",
  },
  {
    q: "Comment fonctionne AgroID ?",
    a: "Quand un agent enregistre une parcelle, elle reçoit un identifiant unique et permanent. Son contour est relevé au GPS et contrôlé, son exploitant est enregistré, puis ses cycles de culture, visites et récoltes s'y rattachent au fil des campagnes.",
  },
  {
    q: "PEST AI fonctionne-t-il sans connexion Internet ?",
    a: "L'application terrain, oui : l'agent peut enregistrer des parcelles hors réseau, et ses saisies partent à la synchronisation dès que le réseau revient. Le Web OS de la coopérative et de l'ONG s'utilise en ligne.",
  },
  {
    q: "Les producteurs reçoivent-ils des conseils ?",
    a: "Oui, par SMS, quand ils l'ont accepté, et par leur agent lors des visites. Les conseils vocaux en langues locales (Fary TTS) et les stations de mesure au champ (AgroShield) sont en préparation.",
  },
  {
    q: "Comment les données des producteurs sont-elles protégées ?",
    a: "Chaque personne ne voit que ce que son rôle autorise. Les ONG et les institutions voient des chiffres agrégés par coopérative, et tout chiffre portant sur moins de 5 personnes est masqué. Aucune donnée agricole n'est vendue ni cédée à des tiers à des fins publicitaires.",
  },
  {
    q: "Les banques et les assureurs voient-ils les données des producteurs ?",
    a: "Seulement avec l'accord du producteur, pour une demande précise. Le score SFA leur explique, facteur par facteur, ce qui rend un producteur fiable ; la décision de crédit ou d'indemnisation reste la leur.",
  },
  {
    q: "Comment déployer PEST AI dans ma coopérative ou mon programme ?",
    a: "Par un pilote sur une campagne : cadrage, enrôlement des producteurs et de leurs parcelles, suivi de la campagne, puis bilan. Contactez-nous pour le préparer ensemble.",
  },
  {
    q: "Qui porte PEST AI et où êtes-vous basés ?",
    a: `PEST AI est développé et opéré par PEST AI SAS, société sénégalaise spécialisée dans les données et l'intelligence artificielle agricoles. Nos équipes sont basées à ${LOCATION}.`,
  },
];
