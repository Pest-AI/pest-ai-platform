# Ressources du site (lot Ressources)

Articles du blog et actualités de pestai.africa, rédigés dans la console PEST AI.

- `Resource` : contenu structuré (titre, résumé, chapô, sections `{id, heading, paragraphs,
  keyPoints}`, sources), catégorie de la liste du site, couverture (photo du site ou image
  importée). Brouillon si `published_at` est vide, programmée si la date est à venir.
- `ContentEditor` : rédacteur désigné par un super-admin. Pas un rôle (règle des 7 rôles
  système) : même principe que les profils d'agronome. Double authentification obligatoire.

API : `public/resources/` (site, sans compte), `editorial/resources/` (super-admins et
rédacteurs), `platform/content-editors/` (super-admins). Les catégories et les clés de photos
doivent rester alignées avec `site/src/content/resources.ts`.

Import des articles fondateurs : `python manage.py import_site_articles` (sans écrasement), lancé
à chaque démarrage par `entrypoint.sh`. Un article fondateur se masque (brouillon), il ne se supprime pas.
