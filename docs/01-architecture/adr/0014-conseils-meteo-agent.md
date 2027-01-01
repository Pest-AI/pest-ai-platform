# 0014 — Conseils météo de la semaine envoyés par l'agent

- **Statut :** Proposé (accepté à la fusion de la pull request).
- **Date :** 01/01/2027
- **Décideurs :** Thierno Bocar Dieng (fondateur)

## Contexte

Le conseil hebdomadaire automatique (lot 17) parle des travaux du calendrier et de la pluie prévue, sans intervention humaine. Les agents veulent aussi envoyer un conseil météo à un producteur ou à un groupe, adapté à la zone, sans avoir à l'écrire de zéro.

## Décision

1. **Brouillon proposé par l'IA.** L'agent choisit des producteurs (ou toute la coopérative, éventuellement une seule culture). La zone est le centre de leurs parcelles actuelles ; sans parcelle, c'est la position du téléphone, arrondie à 0,1°. L'IA reçoit la météo de la maille (14 derniers jours, prévision de 7 jours) et les cultures en cours. Elle propose un conseil de 150 caractères au plus (un seul SMS), sans produit ni dose. L'agent peut demander une autre version (« plus court », « parle du vent »). Sans clé d'IA ou en cas d'erreur, un texte automatique est tiré des mêmes chiffres. Un brouillon n'enregistre rien.
2. **Rien ne part sans l'agent.** Il relit, modifie s'il veut, choisit les canaux (SMS, application, ou les deux) puis envoie. Le serveur refuse un texte qui parle de produit ou de dose. La source est gardée : IA, IA modifiée par l'agent, texte automatique ou texte de l'agent.
3. **Destinataires** : toujours des producteurs de la coopérative de l'agent (500 au plus par envoi).
4. **SMS** : règles du lot 17, inchangées. Il faut l'accord SMS du producteur et le service SMS dans le contrat. Au plus 4 conseils ou alertes par semaine. Pas de SMS si le producteur a les notifications de l'application (il reçoit déjà l'alerte gratuitement). Pas d'envoi la nuit.
5. **Application** : notification et « Conseils du jour » pendant 7 jours (type `climate`, en français : texte libre relu par l'agent).
6. **Permissions existantes** : brouillon et envoi avec `visits.create` + `producers.view`, historique avec `producers.view`. Aucun rôle ni aucune permission n'est modifié.
7. Hors ligne, un conseil relu part au retour du réseau (file d'envoi, `climate_advice`). Le brouillon de l'IA, lui, demande du réseau.

## Données

Migrations additives :
- `messaging.0003` : table `messaging_climate_advice` et table des destinataires.
- `insights.0004` : usage `climate_advice` dans le suivi des coûts de l'IA.

Rien n'est modifié ni supprimé après l'envoi.

## Options écartées

- **Envoi automatique du texte de l'IA** : un agent doit relire, l'IA peut se tromper sur la zone ou le moment.
- **Conseil vocal en wolof** : prévu au lot C.
