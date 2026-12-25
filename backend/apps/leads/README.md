# Demandes du site (`apps.leads`, lot Site 4B)

Demandes envoyées depuis pestai.africa : démonstration, contact, candidature fournisseur.

- Public (sans compte, 10 envois par heure et par adresse) : `POST /api/v1/public/website-requests/`
  (JSON) et `POST /api/v1/public/supplier-applications/` (multipart : `payload` + documents
  `catalogue`, `fiches`, `reglementaire` ; PDF, JPG ou PNG vérifiés par leurs premiers octets,
  10 Mo maximum).
- Console : `GET /api/v1/platform/website-requests/` (filtres `kind`, `status`, `q`),
  `summary/`, fiche (`GET`/`PATCH` statut et note interne), téléchargement des documents.
  Lecture `platform.organizations.view`, écriture `platform.organizations.manage`.
- Anti-abus : champ piège (`website`) → statut « Indésirable », sans e-mail ; l'adresse IP
  n'est jamais stockée, seulement son empreinte.
- E-mails : l'équipe (`LEADS_NOTIFY_EMAIL`, sinon `SUPPORT_EMAIL`) et un accusé de réception à
  la personne, après l'enregistrement ; un échec d'envoi n'annule jamais la demande.
