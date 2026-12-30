# Test du poste Finance & Operations Assistant : réponses dans Google Sheets

Page du test : `https://pestai.africa/recrutement/finance` (cachée : absente du menu et du plan du site, non référencée).

Le candidat ne voit jamais sa note. La notation (questions à choix, budget, justificatifs) se fait côté serveur du site ; chaque test envoyé ajoute une ligne dans l'onglet « Finance & Operations Assistant » d'un tableau Google.

## 1. Créer le tableau et le script (une seule fois)

1. Créer un tableau Google, par exemple « PEST AI Recrutement », et copier son identifiant (la partie de l'adresse entre `/d/` et `/edit`).
2. Aller sur **script.google.com → Nouveau projet** (ou, depuis le tableau, **Extensions → Apps Script**), effacer le code proposé et coller le code ci-dessous en remplaçant l'identifiant :

```javascript
var SHEET_ID = "IDENTIFIANT_DU_TABLEAU";

function doPost(e) {
  var token = PropertiesService.getScriptProperties().getProperty("TOKEN");
  var data = JSON.parse(e.postData.contents);
  if (!token || data.token !== token) return reply({ ok: false });
  var book = SpreadsheetApp.openById(SHEET_ID);
  var sheet = book.getSheetByName(data.sheet) || book.insertSheet(data.sheet);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(data.headers);
    sheet.setFrozenRows(1);
  }
  sheet.appendRow(data.row);
  try {
    sendThanks(data.candidate, data.sheet);
  } catch (err) {
    // L'e-mail est un plus : la réponse reste enregistrée même s'il échoue.
  }
  return reply({ ok: true });
}

function sendThanks(c, role) {
  if (!c || !c.email) return;
  var first = esc(String(c.name || "").split(" ")[0]);
  var site = "https://pestai.africa";
  var html =
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#10231a;max-width:560px">' +
    "<p>Bonjour " + first + ",</p>" +
    "<p>Merci d'avoir pris le temps de passer le test pour le poste <b>" + esc(role) + "</b> chez PEST AI. " +
    "Nous avons bien reçu tes réponses.</p>" +
    "<p>Notre équipe étudie chaque test avec attention et reviendra vers toi par e-mail dans les prochains jours.</p>" +
    "<p>En attendant, découvre ce que nous construisons : PEST AI donne à chaque parcelle une identité numérique " +
    "pour protéger les récoltes et rendre les producteurs finançables.</p>" +
    '<p><a href="' + site + '" style="display:inline-block;background:#184429;color:#ffffff;text-decoration:none;' +
    'padding:12px 22px;border-radius:999px;font-weight:bold">Visiter pestai.africa</a></p>' +
    "<p>À très bientôt,<br>L'équipe PEST AI</p></div>";
  var text =
    "Bonjour " + String(c.name || "").split(" ")[0] + ",\n\n" +
    "Merci d'avoir pris le temps de passer le test pour le poste " + role + " chez PEST AI. " +
    "Nous avons bien reçu tes réponses.\n\n" +
    "Notre équipe étudie chaque test avec attention et reviendra vers toi dans les prochains jours.\n\n" +
    "En attendant, découvre ce que nous construisons : " + site + "\n\nÀ très bientôt,\nL'équipe PEST AI";
  MailApp.sendEmail({ to: c.email, subject: "Merci pour ton test, " + String(c.name || "").split(" ")[0] + " | PEST AI", name: "PEST AI", htmlBody: html, body: text });
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
```

3. **Paramètres du projet** (roue dentée) → **Propriétés du script** → ajouter `TOKEN` avec une longue valeur aléatoire (au moins 32 caractères). Ne l'envoyer à personne.
4. **Déployer → Nouveau déploiement** → type **Application Web** :
   - Exécuter en tant que : **Moi** ;
   - Qui a accès : **Tout le monde**.
   Autoriser l'accès demandé par Google (tableau et envoi d'e-mails), puis copier l'adresse qui finit par `/exec`.

**Modifier le script plus tard** (par exemple pour ajouter l'e-mail) : coller le nouveau code, enregistrer, puis **Déployer → Gérer les déploiements → crayon → Version : Nouvelle version → Déployer**. L'adresse `/exec` ne change pas ; Google redemande l'autorisation si le script utilise un nouveau service (comme l'envoi d'e-mails).

L'e-mail de remerciement part du compte Google qui a déployé le script, sous le nom « PEST AI ». Un compte Gmail gratuit peut envoyer environ 100 e-mails par jour par ce moyen, largement assez pour un recrutement.

## 2. Brancher le site (Vercel, projet du site)

Dans **Settings → Environment Variables**, pour Production (et Preview si besoin) :

| Variable | Valeur |
|---|---|
| `RECRUTEMENT_SHEET_URL` | l'adresse `/exec` du déploiement |
| `RECRUTEMENT_SHEET_TOKEN` | la même valeur que `TOKEN` dans le script |

Puis **Redeploy**. Sans ces deux variables, la page affiche le test mais l'envoi répond « pas encore configuré » ; les réponses restent gardées dans le navigateur du candidat, qui peut réessayer.

## 2 bis. E-mail de remerciement par Brevo (recommandé)

Avec Brevo, l'e-mail part du domaine pestai.africa (expéditeur `no-reply@pestai.africa`, réponses vers `contact@pestai.africa`), avec le logo PEST AI, et arrive beaucoup plus rarement en spam qu'un e-mail envoyé par le script Google.

1. Dans Brevo : **SMTP & API → API Keys → Generate a new API key**, nommée par exemple « Site — recrutement ». La copier (elle ne s'affiche qu'une fois).
2. Dans Vercel (projet du site) → **Settings → Environment Variables** : ajouter `BREVO_API_KEY` (Production et Preview). Facultatif : `RECRUTEMENT_EMAIL_FROM` pour changer l'expéditeur (adresse du domaine pestai.africa authentifié dans Brevo).
3. **Redeploy**.

Dès que `BREVO_API_KEY` existe, le site envoie l'e-mail lui-même et ne transmet plus le nom ni l'e-mail au script Google : le script n'envoie donc plus rien (pas de doublon), il n'a rien à changer. Sans cette clé, c'est le script Google qui envoie l'e-mail, comme avant. Si l'envoi Brevo échoue, la réponse du candidat reste enregistrée.

## 3. Lire et noter les résultats

Une ligne par candidat. Les colonnes clés, dans l'ordre :

- **Note finale (/20)** et **Décision** juste après les coordonnées, pour trier d'un coup d'œil ;
- **Note auto** sur 18 (QCM /7, budget /5, justificatifs /6) et le détail question par question ;
- chaque réponse écrite suivie de sa colonne de note, **à remplir à la main** : **Note organisation (/4)**, **Note message (/4)**, **Note motivation (/2)** ;
- la durée, les **sorties de page**, les **copier-coller tentés**, les **rechargements** et les questions où le temps s'est écoulé.

**Note finale sur 20** = note automatique ramenée sur 10 + les trois notes écrites (sur 10). Tant que les trois notes écrites ne sont pas saisies, la case affiche « À noter (auto x/10) » ; dès la troisième saisie, elle affiche la note sur 20. Le candidat ne voit jamais aucune note.

Grille proposée pour les réponses écrites :

| Réponse | Barème | Ce qu'on attend |
|---|---|---|
| Cas d'organisation | /4 | 1 : prévenir tout de suite le responsable ; 1 : priorité claire (payer en entier un agent ou payer une partie aux deux, avec une raison) ; 1 : solution pour l'agent sans compte (Wave, Orange Money, retrait) avec justificatif ; 1 : suivi du virement attendu et de la régularisation |
| Message de relance | /4 | 1 : poli et professionnel ; 1 : précis (facture, montant, date de la réunion) ; 1 : explique pourquoi c'est nécessaire ; 1 : demande une date et propose une aide |
| Motivation | /2 | 1 : sincère et personnelle ; 1 : lien avec PEST AI ou avec le poste |

Repère : entretien à partir de **12/20**. En entretien, demander au candidat d'expliquer deux de ses réponses.

**Important après une mise à jour des colonnes** : le script n'écrit la ligne d'en-têtes que dans un onglet vide. Supprimer l'ancien onglet « Finance & Operations Assistant » (s'il ne contient que des tests) pour qu'il soit recréé avec les nouvelles colonnes au prochain envoi.

## Limites à connaître

- Bloquer le copier-coller décourage, sans empêcher une photo de l'écran. Les chronomètres par question, les sorties de page notées et l'explication orale en entretien font l'essentiel.
- Un candidat peut repasser le test depuis un autre navigateur : les doublons se repèrent par l'e-mail dans le tableau.
- Après une modification des questions, changer `TEST_VERSION` dans `site/src/content/recrutement/finance-test.ts`.
