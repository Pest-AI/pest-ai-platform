"""Paramètres communs à tous les environnements.

Les valeurs propres à chaque machine ou environnement (secrets, base de données,
chemins GDAL) sont lues depuis les variables d'environnement, ou depuis le fichier
`backend/.env` en local. Voir `backend/.env.example`.
"""

from datetime import timedelta
from pathlib import Path

import environ

from config.observability import init_sentry
from config.storage import LOCAL as LOCAL_STORAGE
from config.storage import file_storage

# backend/
BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env()
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    # Les variables déjà définies dans l'environnement ne sont pas écrasées.
    environ.Env.read_env(_env_file)

PEST_AI_VERSION = "0.0.1"
# Environnement affiché par /api/v1/health/ : local, staging, production.
PEST_AI_ENVIRONMENT = env("PEST_AI_ENVIRONMENT", default="local")
# Routes techniques (lot 13) : ouvertes partout sauf en production, sauf décision contraire.
API_DOCS_ENABLED = env.bool("API_DOCS_ENABLED", default=PEST_AI_ENVIRONMENT != "production")
DJANGO_ADMIN_ENABLED = env.bool("DJANGO_ADMIN_ENABLED", default=PEST_AI_ENVIRONMENT != "production")

# ── Sécurité ──────────────────────────────────────────────
SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=[])

# ── Bibliothèques géographiques (GeoDjango) ───────────────
# Chemins explicites pour macOS (Postgres.app ou Homebrew).
# Laisser vide sur Linux / Docker : Django les trouve tout seul.
GDAL_LIBRARY_PATH = env("GDAL_LIBRARY_PATH", default=None) or None
GEOS_LIBRARY_PATH = env("GEOS_LIBRARY_PATH", default=None) or None

# ── Applications ──────────────────────────────────────────
DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.gis",
]
THIRD_PARTY_APPS = [
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "django_filters",
    "corsheaders",
    "drf_spectacular",
]
# Les apps métier (apps/<nom>) sont ajoutées ici au fil du planning.
LOCAL_APPS = [
    "apps.core",
    "apps.accounts",
    "apps.organizations",
    "apps.actors",
    "apps.parcels",
    "apps.agriculture",
    "apps.sync",
    "apps.field_ops",
    "apps.files",
    "apps.diagnostics",
    "apps.notifications",
    "apps.insights",
    "apps.geo",
    "apps.weather",
    "apps.satellite",
    "apps.messaging",
    "apps.agenda",
    "apps.campaign_plan",
    "apps.producer_space",
    "apps.itineraries",
    "apps.contracts",
    "apps.programs",
    "apps.monitoring",
    "apps.prospects",
    "apps.leads",
    "apps.site_content",
    "apps.workplan",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    # Téléphone perdu ou volé : requêtes de l'appareil refusées (apps/sync/device_guard.py).
    "apps.sync.device_guard.DeviceGuardMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# ── Base de données : PostgreSQL 16 + PostGIS ─────────────
# Format : postgis://UTILISATEUR:MOT_DE_PASSE@HÔTE:PORT/NOM_BASE
DATABASES = {"default": env.db("DATABASE_URL")}
# Render fournit une URL « postgres:// » : on impose toujours le moteur PostGIS.
DATABASES["default"]["ENGINE"] = "django.contrib.gis.db.backends.postgis"
DATABASES["default"]["CONN_MAX_AGE"] = env.int("DB_CONN_MAX_AGE", default=60)

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ── Authentification ──────────────────────────────────────
# Utilisateur personnalisé : connexion par numéro de téléphone (Design v2.2).
AUTH_USER_MODEL = "accounts.User"
# Hachage : PBKDF2 (décision du 20/11/2026).
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# ── Langue et fuseau horaire ──────────────────────────────
LANGUAGE_CODE = "fr"
TIME_ZONE = "Africa/Dakar"
USE_I18N = True
USE_TZ = True

# ── Fichiers statiques ────────────────────────────────────
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# ── API (Django REST Framework) ───────────────────────────
# Tout est privé par défaut : chaque route exige un jeton JWT valide,
# sauf celles qui déclarent explicitement AllowAny (connexion, santé).
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_SCHEMA_CLASS": "apps.core.schema.PestAutoSchema",
    "DEFAULT_FILTER_BACKENDS": ["django_filters.rest_framework.DjangoFilterBackend"],
    # Listes paginées : {"count", "next", "previous", "results"}, 50 éléments par page.
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 50,
    # Limitation de fréquence des routes publiques sensibles (par numéro de téléphone).
    "DEFAULT_THROTTLE_RATES": {
        "account_activation": env.str("THROTTLE_ACCOUNT_ACTIVATION", default="20/hour"),
        "password_reset": env.str("THROTTLE_PASSWORD_RESET", default="5/hour"),
        # Tentatives de connexion par numéro de téléphone (voir apps.accounts.throttling).
        "auth_login": env.str("THROTTLE_AUTH_LOGIN", default="10/min"),
        "auth_pin": env.str("THROTTLE_AUTH_PIN", default="10/min"),
        # Double authentification de la console : codes à 6 chiffres, par compte.
        "auth_mfa": env.str("THROTTLE_AUTH_MFA", default="5/min"),
        # Formulaires du site public (demandes, candidatures), par adresse.
        "public_form": env.str("THROTTLE_PUBLIC_FORM", default="10/hour"),
    },
}

# ── Jetons JWT (SimpleJWT) ────────────────────────────────
# Jeton d'accès court ; jeton de rafraîchissement renouvelé à chaque usage,
# l'ancien étant mis sur liste noire (déconnexion effective).
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env.int("JWT_ACCESS_TOKEN_MINUTES", default=15)),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env.int("JWT_REFRESH_TOKEN_DAYS", default=7)),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
}

# ── Durée des sessions selon l'usage (apps/accounts/sessions.py) ─────────
# Durées sans utilisation : chaque renouvellement repart pour la durée entière.
SESSION_LIFETIMES = {
    "device": timedelta(days=env.int("SESSION_DEVICE_DAYS", default=90)),
    "browser": timedelta(days=env.int("SESSION_BROWSER_DAYS", default=3)),
    "remember": timedelta(days=env.int("SESSION_REMEMBER_DAYS", default=30)),
    "standard": timedelta(hours=env.int("SESSION_STANDARD_HOURS", default=12)),
}
# Un jeton remplacé reste accepté ce délai (deux renouvellements partis en même temps).
SESSION_ROTATION_GRACE_SECONDS = env.int("SESSION_ROTATION_GRACE_SECONDS", default=60)

# ── Session web de l'app terrain (PWA) ────────────────────
# Jeton de renouvellement en cookie httpOnly (voir apps/accounts/web_session.py).
# Origines autorisées : l'adresse de l'app terrain, ex. https://terrain.pestai.africa
WEB_SESSION_ALLOWED_ORIGINS = env.list("WEB_SESSION_ALLOWED_ORIGINS", default=[])
WEB_SESSION_COOKIE_NAME = "pestai_terrain_refresh"
WEB_SESSION_COOKIE_SECURE = env.bool("WEB_SESSION_COOKIE_SECURE", default=True)

# ── Contrôle des contours de parcelles (D-19) ─────────────
# Valeurs de départ, à ajuster après le pilote. Au-delà, le contour est « signalé » (flagged),
# pas refusé : le terrain n'est jamais bloqué, une personne habilitée tranche ensuite.
PARCEL_GEOMETRY_RULES = {
    "MIN_AREA_M2": env.float("PARCEL_MIN_AREA_M2", default=50.0),
    "MAX_AREA_M2": env.float("PARCEL_MAX_AREA_M2", default=500_000.0),  # 50 ha
    "MAX_GPS_ACCURACY_M": env.float("PARCEL_MAX_GPS_ACCURACY_M", default=10.0),
    "MAX_OVERLAP_PERCENT": env.float("PARCEL_MAX_OVERLAP_PERCENT", default=5.0),
    # Décision du 24/11/2026 (option A) : un contour tracé à la main ou importé d'un fichier
    # reste « à confirmer par un relevé terrain » (relevé GPS ou décision d'un habilité).
    "FIELD_SURVEY_REQUIRED_METHODS": env.list(
        "PARCEL_FIELD_SURVEY_REQUIRED_METHODS",
        default=[
            "manual_drawing",
            "manual_coordinates",
            "import_kml",
            "import_geojson",
            "import_shapefile",
            "import_csv",
        ],
    ),
}

# ── Documentation de l'API (OpenAPI 3) ────────────────────
SPECTACULAR_SETTINGS = {
    "TITLE": "PEST AI OS — API",
    "DESCRIPTION": (
        "API centrale de PEST AI OS : comptes, organisations, producteurs, parcelles, "
        "observations, diagnostics.\n\n"
        "**Authentification** : `Authorization: Bearer <jeton>` "
        "(voir `POST /api/v1/auth/token/`).\n\n"
        "**Espace de travail** : les routes d'organisation exigent l'en-tête "
        "`X-Workspace: org:<uuid>`."
    ),
    "VERSION": PEST_AI_VERSION,
    "SERVE_INCLUDE_SCHEMA": False,
    "SCHEMA_PATH_PREFIX": r"/api/v1",
    "COMPONENT_SPLIT_REQUEST": True,
    "ENUM_NAME_OVERRIDES": {
        "ClimateSourceEnum": "apps.messaging.models.ClimateSource",
        "GeneralConditionEnum": "apps.field_ops.models.GeneralCondition",
        "ProspectStageEnum": "apps.prospects.models.Stage",
        "LaunchProgrammeEnum": "apps.workplan.starter.PACK_CHOICES",
        "VegetationStateEnum": "apps.satellite.selectors.VEGETATION_STATES",
        "SatelliteProviderStateEnum": "apps.satellite.api.PROVIDER_STATES",
        "MonitoringFrequencyEnum": "apps.monitoring.models.Frequency",
        "IndicatorLevelEnum": "apps.monitoring.models.Level",
        "IndicatorKindEnum": "apps.monitoring.models.Kind",
        "IndicatorDirectionEnum": "apps.monitoring.models.Direction",
        "IndicatorMethodStatusEnum": "apps.monitoring.models.MethodStatus",
        "IndicatorStatusEnum": "apps.monitoring.selectors.STATUS_CHOICES",
        "ReportStatusEnum": "apps.monitoring.models.ReportStatus",
        "ReportKindEnum": "apps.monitoring.models.ReportKind",
        "ProspectSectorEnum": "apps.prospects.models.Sector",
        "WebsiteRequestKindEnum": "apps.leads.models.Kind",
        "WebsiteRequestStatusEnum": "apps.leads.models.Status",
        "ResourceKindEnum": "apps.site_content.models.Kind",
        "TaskKindEnum": "apps.workplan.models.TaskKind",
        "TaskStatusEnum": "apps.workplan.models.TaskStatus",
        "TaskPriorityEnum": "apps.workplan.models.Priority",
        "StageEnum": "apps.agriculture.models.CampaignStageCode",
        "WebSessionKindEnum": "apps.accounts.sessions.WEB_KINDS",
        "NotificationKindEnum": "apps.notifications.models.Kind",
        "SoilReliabilityLevelEnum": "apps.parcels.soil_assessment.RELIABILITY_LEVELS",
        "LevelEnum": "apps.diagnostics.models.AlertLevel",
        "SoilReviewDecisionEnum": "apps.parcels.models.SoilReviewDecision",
        "SoilAssessmentStatusEnum": "apps.parcels.soil_assessment.ASSESSMENT_STATUSES",
        "SmsCancelReasonEnum": "apps.messaging.models.SmsCancelReason",
        "MembershipStatusEnum": "apps.organizations.models.MembershipStatus",
        "EmployerEnum": "apps.organizations.models.Employer",
        "DiagnosticStatusEnum": "apps.diagnostics.models.DiagnosticStatus",
        "KnowledgeKindEnum": "apps.diagnostics.models.KnowledgeKind",
        "AnalysisStatusEnum": "apps.diagnostics.models.AnalysisStatus",
        "DiagnosticDecisionEnum": "apps.diagnostics.models.ReviewDecision",
        "ResearchCaseStatusEnum": "apps.diagnostics.models.CaseStatus",
        "DossierStatusEnum": "apps.diagnostics.models.DossierStatus",
        "ItineraryStatusEnum": "apps.itineraries.models.ItineraryStatus",
        "StepKindEnum": "apps.itineraries.models.StepKind",
        "StepAnchorEnum": "apps.itineraries.models.StepAnchor",
        "StepCheckStatusEnum": "apps.itineraries.models.CheckStatus",
        "DelayCodeEnum": "apps.itineraries.calendars.DELAY_CODES",
        "DelaySeverityEnum": "apps.itineraries.calendars.DELAY_SEVERITIES",
        "SeverityEnum": "apps.diagnostics.models.Severity",
        "ObservationSourceEnum": "apps.field_ops.models.ObservationSource",
        "ProducerStatusEnum": "apps.actors.models.ProducerStatus",
        "SexEnum": "apps.actors.models.Sex",
        "PreferredLanguageEnum": "apps.accounts.models.Language",
        "OrganizationStatusEnum": "apps.organizations.models.OrganizationStatus",
        "ParcelStatusEnum": "apps.parcels.models.ParcelStatus",
        "ParcelRegistrationChannelEnum": "apps.parcels.models.ParcelRegistrationChannel",
        "ProducerRegistrationChannelEnum": "apps.actors.models.RegistrationChannel",
        "OwnershipVerificationEnum": "apps.parcels.models.OwnershipVerification",
        "OperatorVerificationEnum": "apps.parcels.models.OperatorVerification",
        "CultivationUnitStatusEnum": "apps.parcels.models.CultivationUnitStatus",
        "ParcelImportStatusEnum": "apps.parcels.models.ImportStatus",
        "ImportLineStatusEnum": ["ok", "flagged", "refused"],
        "SeasonTypeEnum": "apps.agriculture.models.SeasonType",
        "CampaignStatusEnum": "apps.agriculture.models.CampaignStatus",
        "CropCycleStatusEnum": "apps.agriculture.models.CropCycleStatus",
        "OperationTypeEnum": "apps.agriculture.models.OperationType",
        "RecordSourceEnum": "apps.agriculture.models.RecordSource",
        "MeasurementMethodEnum": "apps.agriculture.models.MeasurementMethod",
    },
    "TAGS": [
        {"name": "auth", "description": "Connexion, jetons JWT, déconnexion."},
        {"name": "me", "description": "Compte de l'utilisateur connecté."},
        {"name": "organization", "description": "Organisation de l'espace de travail actif."},
        {"name": "memberships", "description": "Membres et rôles de l'organisation active."},
        {"name": "platform", "description": "Administration de la plateforme (super_admin)."},
        {
            "name": "parcels",
            "description": "Parcelles, AgroID, contours GeoJSON, propriété et exploitation.",
        },
    ],
}

# ── CORS (frontend Next.js, site de documentation) ────────
CORS_ALLOWED_ORIGINS = env.list("CORS_ALLOWED_ORIGINS", default=[])
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS", default=[])

# ── Cache partagé (sécurité, 23/12/2026) ──────────────────
# Table en base, commune à tous les processus et instances : les limites de tentatives
# (connexion, code PIN, activation) comptent pour tout le serveur, pas par processus. Table
# créée par la migration `accounts 0004_cache_partage` (createcachetable, idempotent).
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "pestai_cache",
        "TIMEOUT": 300,
        "OPTIONS": {"MAX_ENTRIES": 50000, "CULL_FREQUENCY": 4},
    }
}

# ── Suivi des erreurs (Sentry, 23/12/2026) ────────────────
# Actif seulement si SENTRY_DSN est renseigné (Render) ; aucune donnée personnelle envoyée
# (config/observability.py).
# Espace de démonstration (commande seed_demo, staging seulement) : mot de passe des comptes.
DEMO_PASSWORD = env("DEMO_PASSWORD", default="")

SENTRY_DSN = env("SENTRY_DSN", default="")
SENTRY_ENABLED = init_sentry(SENTRY_DSN, PEST_AI_ENVIRONMENT, env("RENDER_GIT_COMMIT", default=""))

# ── Journalisation ────────────────────────────────────────
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "simple": {"format": "{asctime} {levelname} {name} {message}", "style": "{"},
    },
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "simple"}},
    "root": {"handlers": ["console"], "level": env("LOG_LEVEL", default="INFO")},
    "loggers": {
        # Événements de sécurité (accès refusés, accès inter-organisations, changements
        # de rôles). Remplacé par le journal d'audit en base au J26.
        "pestai.security": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

# Fichiers (J21) : photos et pièces jointes, jamais servis directement (lecture contrôlée par
# l'API). Cloudflare R2 si les variables R2_* sont renseignées (voir config/storage.py), sinon
# disque local (MEDIA_ROOT). Taille des envois JSON : une photo compressée par l'app fait 200 à
# 600 Ko ; plafond d'un fichier 4 Mo.
MEDIA_ROOT = env("MEDIA_ROOT", default=str(BASE_DIR / "media"))
STORAGES = {
    "default": file_storage(env, PEST_AI_ENVIRONMENT),
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
FILES_ON_R2 = STORAGES["default"]["BACKEND"] != LOCAL_STORAGE["BACKEND"]
FILES_BUCKET = env("FILES_BUCKET", default="") or (env("R2_BUCKET") if FILES_ON_R2 else "local")
FILES_MAX_BYTES = env.int("FILES_MAX_BYTES", default=4 * 1024 * 1024)
DATA_UPLOAD_MAX_MEMORY_SIZE = env.int("DATA_UPLOAD_MAX_MEMORY_SIZE", default=8 * 1024 * 1024)

# Diagnostics (semaine 5). Clé saisie dans Render, jamais dans le dépôt ; absente : pas d'IA,
# les demandes vont directement à l'agronome. Brouillons de la base de connaissances :
# seulement en staging, en attendant leur validation (D-24).
ANTHROPIC_API_KEY = env("ANTHROPIC_API_KEY", default="")
DIAGNOSTIC_AI_MODEL = env("DIAGNOSTIC_AI_MODEL", default="claude-sonnet-5-5")
DIAGNOSTIC_USE_DRAFT_KNOWLEDGE = env.bool("DIAGNOSTIC_USE_DRAFT_KNOWLEDGE", default=False)
# Itinéraires techniques en brouillon proposés aux cycles (staging, avant validation).
ITINERARY_USE_DRAFTS = env.bool("ITINERARY_USE_DRAFTS", default=DIAGNOSTIC_USE_DRAFT_KNOWLEDGE)
# Météo (lot 5) : NASA POWER sans clé (14 derniers jours) ; prévisions Open-Meteo seulement avec
# l'abonnement commercial (clé saisie dans Render, jamais dans le code).
WEATHER_FETCH = env.bool("WEATHER_FETCH", default=True)
OPEN_METEO_API_KEY = env("OPEN_METEO_API_KEY", default="")
# Lot 44 (ADR-0010) : imagerie satellite. Fournisseur vide = service désactivé. Identifiants
# Copernicus et secret de la tâche interne saisis dans Render, jamais dans le code.
SATELLITE_PROVIDER = env("SATELLITE_PROVIDER", default="")
COPERNICUS_CLIENT_ID = env("COPERNICUS_CLIENT_ID", default="")
COPERNICUS_CLIENT_SECRET = env("COPERNICUS_CLIENT_SECRET", default="")
SATELLITE_REFRESH_SECRET = env("SATELLITE_REFRESH_SECRET", default="")
SATELLITE_MONTHLY_REQUESTS = env.int("SATELLITE_MONTHLY_REQUESTS", default=10000)
SATELLITE_MONTHLY_UNITS = env.int("SATELLITE_MONTHLY_UNITS", default=10000)
SATELLITE_ALERT_PCT = env.int("SATELLITE_ALERT_PCT", default=75)
SATELLITE_STOP_PCT = env.int("SATELLITE_STOP_PCT", default=90)
SATELLITE_MIN_VALID_PCT = env.int("SATELLITE_MIN_VALID_PCT", default=70)
SATELLITE_MIN_VALID_PIXELS = env.int("SATELLITE_MIN_VALID_PIXELS", default=20)
SATELLITE_STALE_HOURS = env.int("SATELLITE_STALE_HOURS", default=24)
# Lot 7 : lecture vocale ADIA (clé saisie dans Render, jamais côté client) et wolof en brouillon.
ADIA_API_KEY = env("ADIA_API_KEY", default="")
ADIA_TTS_VOICE = env("ADIA_TTS_VOICE", default="marietou")
ADIA_TIMEOUT_SECONDS = env.int("ADIA_TIMEOUT_SECONDS", default=150)
ADIA_DAILY_LIMIT = env.int("ADIA_DAILY_LIMIT", default=40)
# Lot 8 : gestion des tokens du diagnostic (plafond par réponse, quota mensuel par organisation).
# Plafond de sortie : les modèles récents réfléchissent avant de répondre (tokens comptés).
DIAGNOSTIC_AI_MAX_TOKENS = env.int("DIAGNOSTIC_AI_MAX_TOKENS", default=8000)
DIAGNOSTIC_AI_MONTHLY_LIMIT = env.int("DIAGNOSTIC_AI_MONTHLY_LIMIT", default=500)
# Diagnostics demandés par le producteur lui-même : par parcelle et par mois (lot 9).
PRODUCER_DIAGNOSTICS_PER_MONTH = env.int("PRODUCER_DIAGNOSTICS_PER_MONTH", default=3)
# Décision du 01/01/2027 : diagnostic du producteur ouvert ces jours avant et après une étape
# « à surveiller » de son itinéraire (sans étape à surveiller : règle d'avant).
DIAGNOSTIC_WATCH_DAYS = env.int("DIAGNOSTIC_WATCH_DAYS", default=5)
# Messages vocaux des producteurs : traitement à part (thread), "inline" en test, "off".
PRODUCER_VOICE_MODE = env("PRODUCER_VOICE_MODE", default="thread")
# Notifications sur le téléphone (Web Push, lot 8) : clés VAPID générées une fois par
# `manage.py generate_vapid_keys`, saisies dans Render. Sans clés : rien n'est envoyé.
# SMS aux producteurs (lot 17) : API SMS d'Orange Sénégal. Clés saisies dans Render par le
# fondateur ; sans clés, les SMS sont seulement enregistrés (« envoi non branché »).
ORANGE_SMS_CLIENT_ID = env("ORANGE_SMS_CLIENT_ID", default="")
ORANGE_SMS_CLIENT_SECRET = env("ORANGE_SMS_CLIENT_SECRET", default="")
ORANGE_SMS_SENDER_NUMBER = env("ORANGE_SMS_SENDER_NUMBER", default="2210000")
ORANGE_SMS_SENDER_NAME = env("ORANGE_SMS_SENDER_NAME", default="")
SMS_MODE = env("SMS_MODE", default="thread")
SMS_WEEKLY_LIMIT = env.int("SMS_WEEKLY_LIMIT", default=4)
SMS_DAILY_LIMIT = env.int("SMS_DAILY_LIMIT", default=300)
SMS_COST_FCFA = env.float("SMS_COST_FCFA", default=10)
# Pas de SMS la nuit (heure de Dakar) : de SMS_QUIET_FROM h à SMS_QUIET_UNTIL h.
SMS_QUIET_FROM = env.int("SMS_QUIET_FROM", default=21)
SMS_QUIET_UNTIL = env.int("SMS_QUIET_UNTIL", default=6)
VAPID_PUBLIC_KEY = env("VAPID_PUBLIC_KEY", default="")
VAPID_PRIVATE_KEY = env("VAPID_PRIVATE_KEY", default="")
VAPID_SUBJECT = env("VAPID_SUBJECT", default="mailto:contact@pestai.africa")

# E-mails (lot 28B) : invitations des ONG et des agronomes, par le relais SMTP de Brevo.
# Identifiants saisis dans Render par le fondateur, jamais dans le dépôt.
# EMAIL_DELIVERY : "smtp" (envoi réel, dès qu'un mot de passe SMTP est saisi), "console"
# (en local : l'e-mail s'affiche dans le terminal), "off" (staging ou production sans
# identifiants : rien n'est envoyé, la console affiche le code à transmettre).
EMAIL_HOST = env("EMAIL_HOST", default="smtp-relay.brevo.com")
EMAIL_PORT = env.int("EMAIL_PORT", default=587)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env.bool("EMAIL_USE_TLS", default=True)
EMAIL_TIMEOUT = env.int("EMAIL_TIMEOUT", default=10)
EMAIL_DELIVERY = env(
    "EMAIL_DELIVERY",
    default=(
        "smtp" if EMAIL_HOST_PASSWORD else ("console" if PEST_AI_ENVIRONMENT == "local" else "off")
    ),
)
EMAIL_BACKEND = (
    "django.core.mail.backends.console.EmailBackend"
    if EMAIL_DELIVERY == "console"
    else "django.core.mail.backends.smtp.EmailBackend"
)
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="PEST AI <no-reply@pestai.africa>")
# Adresse du Web OS, pour les liens des e-mails (page « Activer mon compte »).
WEB_APP_URL = env("WEB_APP_URL", default="http://localhost:3000").rstrip("/")
# Lot 28C : adresse d'aide affichée dans les e-mails et sur « Mot de passe oublié ».
SUPPORT_EMAIL = env("SUPPORT_EMAIL", default="contact@pestai.africa")
# Lot Site 4B : qui reçoit les demandes du site (par défaut, l'adresse d'aide).
LEADS_NOTIFY_EMAIL = env("LEADS_NOTIFY_EMAIL", default="")
# Lot 28C : un lien « mot de passe oublié » est valable 1 heure (et une seule fois).
PASSWORD_RESET_TIMEOUT = env.int("PASSWORD_RESET_TIMEOUT", default=3600)
PUSH_MODE = env("PUSH_MODE", default="thread")
# Alertes du producteur (lot 8) : seuils.
ALERT_HEAVY_RAIN_MM = env.int("ALERT_HEAVY_RAIN_MM", default=30)
ALERT_HEAT_C = env.int("ALERT_HEAT_C", default=40)
ALERT_DRY_DAYS = env.int("ALERT_DRY_DAYS", default=10)
PRODUCER_WOLOF_DRAFTS = env.bool("PRODUCER_WOLOF_DRAFTS", default=DIAGNOSTIC_USE_DRAFT_KNOWLEDGE)
# Lot 20G (décision du 09/12/2026) : le producteur passe par une coopérative et ne crée ni champ
# ni cycle. True rouvre la gestion de son espace (producteur indépendant, phase 2 ou 3).
PRODUCER_SELF_MANAGEMENT = env.bool("PRODUCER_SELF_MANAGEMENT", default=False)
# Lot 21B (décision du 09/12/2026) : administrateur et gérant de coopérative en supervision
# (consultation) ; PEST AI et ses agents enrôlent. False rend l'ancienne gestion par la
# coopérative.
COOP_SUPERVISION = env.bool("COOP_SUPERVISION", default=True)
# Lot 21C : un service absent du contrat en cours est fermé (false : tout reste ouvert).
CONTRACT_SERVICES_ENFORCED = env.bool("CONTRACT_SERVICES_ENFORCED", default=True)
# Jours de grâce après la fin d'un contrat non renouvelé, avant la fermeture des services.
CONTRACT_GRACE_DAYS = env.int("CONTRACT_GRACE_DAYS", default=30)
# Seuil en trois niveaux (lot 2) : confiance à partir de laquelle des premiers conseils sans
# produit sont montrés avant l'agronome, et seuil de la confiance moyenne.
# Lot 19C : 75 % (consigne du fondateur, 08/12/2026 ; 0,8 avant). Réglable par variable.
DIAGNOSTIC_HIGH_CONFIDENCE = env.float("DIAGNOSTIC_HIGH_CONFIDENCE", default=0.75)
DIAGNOSTIC_MEDIUM_CONFIDENCE = env.float("DIAGNOSTIC_MEDIUM_CONFIDENCE", default=0.5)
# Confiance minimale de l'IA dans la culture reconnue pour demander une confirmation.
DIAGNOSTIC_CROP_CHECK_CONFIDENCE = env.float("DIAGNOSTIC_CROP_CHECK_CONFIDENCE", default=0.7)
# « thread » : analyse lancée en arrière-plan après l'enregistrement ; « inline » : tests ;
# « off » : rien de lancé (commande `run_diagnostics`).
DIAGNOSTIC_ANALYSIS_MODE = env("DIAGNOSTIC_ANALYSIS_MODE", default="thread")
