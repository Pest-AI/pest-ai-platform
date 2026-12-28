# 0010 — Imagerie satellite et moteur de recommandations

- **Statut :** Accepté
- **Date :** 26/12/2026
- **Décideurs :** Thierno Bocar Dieng (CEO)

## Contexte

Le registre de décisions v2.1 (F-02) classait l'exploitation satellite en phase 2, avec des points d'extension seulement. Le fondateur veut l'intégrer dès maintenant, avec des services gratuits, pour suivre la végétation de chaque parcelle en culture, alerter l'agronome et, plus tard, proposer des produits payants (certificat de parcelle, suivi de bassin, dossier de sinistre). Conception complète : document « Lot 44 — Satellite et moteur de recommandations » du projet.

## Décision

1. Lever le report F-02 **pour l'imagerie satellite seulement** (le SFA reste en phase 2).
2. Créer l'app `satellite` et une couche de fournisseurs interchangeables `SatelliteProvider` (`scenes`, `statistics`, puis `preview` avec les écrans). Le fournisseur se choisit par réglage (`SATELLITE_PROVIDER`), jamais dans les écrans.
3. Sources gratuites : **Copernicus Data Space** (Sentinel Hub Statistical API, Sentinel-2 L2A, 10 m) en principal ; **Earth Search** (Element 84) en secours. Google Earth Engine est écarté (gratuit seulement pour un usage non commercial).
4. Observations **en ajout seul** par parcelle, ou par unité de culture quand elle a son contour, avec un statut : exploitable (≥ 70 % de pixels valides), nuageuse, trop petite (< 20 pixels valides), contour à confirmer (contour non relevé au GPS). Seuils réglables, à confirmer pendant le pilote.
5. Seules les parcelles d'un **cycle de culture en cours** sont suivies. Quota mensuel suivi : alerte à 75 %, arrêt des nouveaux calculs à 90 %.
6. Exécution par **tâche GitHub programmée** (chaque jour à 7 h UTC) qui appelle une route interne protégée par un secret, et par **rattrapage à l'ouverture** d'une fiche (plus de 24 h). Pas de tâche planifiée Render.
7. Moteur de règles explicable (lots 44C et 44D), seuils validés par les agronomes ; première campagne en mode observation ; aucune recommandation sensible au producteur sans validation.

## Conséquences

- Nouvelles clés dans Render, saisies par le fondateur : `SATELLITE_PROVIDER`, `COPERNICUS_CLIENT_ID`, `COPERNICUS_CLIENT_SECRET`, `SATELLITE_REFRESH_SECRET` ; le même secret et l'adresse de l'API dans les secrets GitHub.
- Earth Search ne fournit, en 44A, que la liste des passages : calculer ses indices demanderait de lire les images (rasterio, dépendance lourde), à décider plus tard.
- Nouveau référentiel à remplir (courbes de végétation), consommation suivie dans la console.

## Risques

Nuages en hivernage (images rares de juillet à septembre, Sentinel-1 radar en v2) ; petites parcelles ; fausses alertes au début ; quota gratuit dépassé si le nombre de parcelles grandit vite.
