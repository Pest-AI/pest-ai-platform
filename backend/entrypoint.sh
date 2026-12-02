#!/bin/sh
# Démarrage du conteneur de production (Render).
# 1. Applique les migrations (les 7 rôles se chargent automatiquement ensuite).
# 2. Crée le compte d'administration initial si les variables sont définies (idempotent).
# 3. Charge la base de connaissances initiale : ajoute seulement ce qui manque, ne réécrit
#    jamais une fiche corrigée par un agronome (idempotent). Un échec ne bloque pas le démarrage.
# 4. Lance gunicorn.
set -e

echo "[démarrage] Migrations…"
python manage.py migrate --noinput

echo "[démarrage] Compte d'administration initial…"
python manage.py ensure_initial_admin

echo "[démarrage] Base de connaissances…"
python manage.py load_knowledge_base || echo "[démarrage] Base de connaissances non chargée (voir l'erreur ci-dessus) ; le serveur démarre quand même."
echo "[démarrage] Itinéraires de référence (brouillons)…"
python manage.py load_reference_itineraries || echo "[démarrage] Itinéraires de référence non chargés ; le serveur démarre quand même."
# Demandes de diagnostic restées en attente (redémarrage) : analysées en arrière-plan.
(python manage.py run_diagnostics || echo "[démarrage] Reprise des diagnostics en attente impossible.") &

echo "[démarrage] Serveur sur le port ${PORT:-10000}"
exec gunicorn config.wsgi:application \
    --bind "0.0.0.0:${PORT:-10000}" \
    --workers "${GUNICORN_WORKERS:-2}" \
    --timeout "${GUNICORN_TIMEOUT:-60}" \
    --access-logfile - \
    --error-logfile -
