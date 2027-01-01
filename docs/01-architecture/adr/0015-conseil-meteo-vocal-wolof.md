# 0015 — Conseil météo : message vocal en wolof enregistré par l'agent

- **Statut :** Proposé (accepté à la fusion de la pull request). Complète l'ADR-0014.
- **Date :** 01/01/2027
- **Décideurs :** Thierno Bocar Dieng (fondateur)

## Contexte

Beaucoup de producteurs lisent mal le français. Le conseil météo écrit (ADR-0014) doit aussi pouvoir s'écouter en wolof. Le wolof écrit de la plateforme n'est pas encore relu par un locuteur (`WOLOF_REVIEWED = False`), et une voix de synthèse lirait un texte qui n'a pas été relu.

## Décision

1. **La voix est celle de l'agent.** Il enregistre lui-même le message en wolof, jusqu'à 2 minutes, dans l'app terrain. Pas de voix de synthèse (ADIA) pour ce conseil.
2. **L'IA aide, sans parler à la place de l'agent.** Si on le lui demande, elle propose une version wolof du conseil à côté du texte français. C'est une aide à la lecture : l'agent la corrige, ou l'ignore et parle librement. Elle est marquée « brouillon de l'IA ». Une proposition qui parle de produit est écartée. Le texte wolof lu est gardé, s'il est fourni.
3. **Tous les destinataires reçoivent la voix en plus du texte.** Dans l'application, le bouton « Écouter » du conseil joue l'enregistrement, et la notification précise « Message vocal en wolof (x s) ». Le SMS garde le texte seul : un SMS ne transporte pas de son.
4. L'agent peut réécouter ses envois (`GET /api/v1/climate-advice/{id}/audio/`). Le producteur écoute par la route existante `POST /api/v1/me/advice/audio/`, sans service voix au contrat.
5. Hors ligne, l'enregistrement part avec le conseil dans la file d'envoi (environ 400 Ko pour 90 s).

## Données

Migration additive `messaging.0004` : `wolof_script`, `audio_key`, `audio_mime`, `audio_seconds` sur `messaging_climate_advice`. Le son est stocké dans le stockage des fichiers (`climate-audio/<organisation>/<conseil>`). Rien n'est modifié ni supprimé après l'envoi.

## Options écartées

- **Voix de synthèse ADIA sur un wolof généré par l'IA** : le texte ne serait pas relu. La voix d'un agent connu inspire aussi plus confiance.
- **Voix réservée aux producteurs qui préfèrent le wolof** : décision du fondateur, tous la reçoivent.
