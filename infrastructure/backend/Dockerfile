# Image de production de l'API PEST AI OS (Render, mode Docker).
# Contexte de construction : le dossier backend/ (voir render.yaml).
#
# Debian 13 « trixie » fournit GDAL 3.10 : la production respecte GDAL >= 3.9
# exigé par Django pour bloquer les accès réseau des références spatiales (ADR-0007).
FROM python:3.12-slim-trixie

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DJANGO_SETTINGS_MODULE=config.settings.production \
    PORT=10000

# Bibliothèques géographiques pour GeoDjango (GDAL, GEOS, PROJ).
RUN apt-get update \
    && apt-get install -y --no-install-recommends gdal-bin libgdal-dev binutils libproj-dev \
    && rm -rf /var/lib/apt/lists/*

# Mise en page des PDF (WeasyPrint, lot 43D2) : Pango, HarfBuzz et fontconfig.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0 fontconfig \
    && rm -rf /var/lib/apt/lists/*

# Client PostgreSQL 16 (pg_dump, pg_restore, psql) pour les sauvegardes (BM-25) : même version
# que la base Render, depuis le dépôt officiel PostgreSQL (Debian fournit la 17, dont les
# archives ne se restaurent pas proprement dans une base 16).
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && install -d /usr/share/postgresql-common/pgdg \
    && curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc \
       https://www.postgresql.org/media/keys/ACCC4CF8.asc \
    && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt trixie-pgdg main" \
       > /etc/apt/sources.list.d/pgdg.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends postgresql-client-16 \
    && apt-get purge -y curl \
    && rm -rf /var/lib/apt/lists/*
ENV PATH="/usr/lib/postgresql/16/bin:${PATH}"

WORKDIR /app

# Dépendances d'abord : couche mise en cache tant que requirements/ ne change pas.
COPY requirements/ requirements/
RUN pip install -r requirements/production.txt

COPY . .

# Fichiers statiques (admin Django) servis par WhiteNoise.
# Valeurs factices : uniquement pour cette étape de construction, jamais utilisées à l'exécution.
RUN DJANGO_SECRET_KEY=construction-uniquement \
    DATABASE_URL=postgis://construction@localhost/construction \
    python manage.py collectstatic --noinput

# L'application ne tourne pas en root.
RUN useradd --create-home --uid 1000 pestai \
    && chmod +x /app/entrypoint.sh \
    && chown -R pestai:pestai /app
USER pestai

EXPOSE 10000
CMD ["/app/entrypoint.sh"]
