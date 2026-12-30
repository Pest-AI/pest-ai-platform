# Test du poste Finance & Operations Assistant : réponses dans Google Sheets

Page du test : `https://pestai.africa/recrutement/finance` (cachée : absente du menu et du plan du site, non référencée).

Le candidat ne voit jamais sa note. La notation (questions à choix, budget, justificatifs) se fait côté serveur du site ; chaque test envoyé ajoute une ligne dans l'onglet « Finance & Operations Assistant » d'un tableau Google.

## 1. Créer le tableau et le script (une seule fois)

1. Créer un tableau Google, par exemple « PEST AI · Recrutement ».
2. Menu **Extensions → Apps Script**, effacer le code proposé et coller :

```javascript
function doPost(e) {
  var token = PropertiesService.getScriptProperties().getProperty("TOKEN");
  var data = JSON.parse(e.postData.contents);
  if (!token || data.token !== token) return reply({ ok: false });
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(data.sheet) || book.insertSheet(data.sheet);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(data.headers);
    sheet.setFrozenRows(1);
  }
  sheet.appendRow(data.row);
  return reply({ ok: true });
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
```

3. **Paramètres du projet** (roue dentée) → **Propriétés du script** → ajouter `TOKEN` avec une longue valeur aléatoire (au moins 32 caractères). Ne l'envoyer à personne.
4. **Déployer → Nouveau déploiement** → type **Application Web** :
   - Exécuter en tant que : **Moi** ;
   - Qui a accès : **Tout le monde**.
   Autoriser l'accès demandé par Google, puis copier l'adresse qui finit par `/exec`.

## 2. Brancher le site (Vercel, projet du site)

Dans **Settings → Environment Variables**, pour Production (et Preview si besoin) :

| Variable | Valeur |
|---|---|
| `RECRUTEMENT_SHEET_URL` | l'adresse `/exec` du déploiement |
| `RECRUTEMENT_SHEET_TOKEN` | la même valeur que `TOKEN` dans le script |

Puis **Redeploy**. Sans ces deux variables, la page affiche le test mais l'envoi répond « pas encore configuré » ; les réponses restent gardées dans le navigateur du candidat, qui peut réessayer.

## 3. Lire les résultats

Une ligne par candidat : coordonnées, **note automatique sur 18** (QCM /7, budget /5, justificatifs /6, détail question par question), les trois réponses écrites à noter soi-même, la durée, le nombre de **sorties de page**, de **copier-coller tentés**, de **rechargements**, et les questions où le temps s'est écoulé.

Repère proposé : entretien à partir de 12/18 si les réponses écrites tiennent la route. En entretien, demander au candidat d'expliquer deux de ses réponses.

## Limites à connaître

- Bloquer le copier-coller décourage, sans empêcher une photo de l'écran. Les chronomètres par question, les sorties de page notées et l'explication orale en entretien font l'essentiel.
- Un candidat peut repasser le test depuis un autre navigateur : les doublons se repèrent par l'e-mail dans le tableau.
- Après une modification des questions, changer `TEST_VERSION` dans `site/src/content/recrutement/finance-test.ts`.
