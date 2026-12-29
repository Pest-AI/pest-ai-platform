"""Référentiel des rôles et permissions.

Les SEPT rôles sont ceux validés par le fondateur (Database Design v2.2, 9.2) :
aucun autre rôle ne peut exister (contrainte CHECK en base).

Le catalogue de permissions ci-dessous ne couvre que le domaine Identité &
organisations. La v2.2 fixe le format « domaine.action » et les portées, mais
pas la matrice complète rôle × permission : ce catalogue est une PROPOSITION
technique à valider par le fondateur. Les autres domaines ajouteront leurs
permissions dans leurs missions.
"""

SUPER_ADMIN = "super_admin"
ORGANIZATION_ADMIN = "organization_admin"
COOPERATIVE_MANAGER = "cooperative_manager"
FIELD_AGENT = "field_agent"
AGRONOMIST = "agronomist"
PRODUCER = "producer"
PROGRAM_MANAGER = "program_manager"

SCOPE_ORGANIZATION = "organization"
SCOPE_PLATFORM = "platform"
SCOPE_PERSONAL = "personal"

# (code, nom métier, portée, description)
SYSTEM_ROLES = [
    (
        SUPER_ADMIN,
        "Super Admin",
        SCOPE_PLATFORM,
        "Administration globale de la plateforme ; accès inter-organisations "
        "justifié, limité et tracé.",
    ),
    (
        ORGANIZATION_ADMIN,
        "Organization Admin",
        SCOPE_ORGANIZATION,
        "Gère l'organisation, ses membres et l'attribution des rôles d'organisation.",
    ),
    (
        COOPERATIVE_MANAGER,
        "Cooperative Manager",
        SCOPE_ORGANIZATION,
        "Gestion opérationnelle : producteurs, parcelles, campagnes, missions, "
        "supervision des agents.",
    ),
    (
        FIELD_AGENT,
        "Field Agent",
        SCOPE_ORGANIZATION,
        "Missions assignées, visites, parcelles, observations, synchronisation.",
    ),
    (
        AGRONOMIST,
        "Agronomist",
        SCOPE_ORGANIZATION,
        "Revue des diagnostics, validation des recommandations.",
    ),
    (
        PRODUCER,
        "Producer",
        SCOPE_ORGANIZATION,
        "Dans une organisation : ses parcelles, cycles et recommandations validées.",
    ),
    (
        PROGRAM_MANAGER,
        "Program Manager",
        SCOPE_ORGANIZATION,
        "Programmes de son organisation, bénéficiaires, indicateurs.",
    ),
]
ROLE_CODES = [code for code, *_ in SYSTEM_ROLES]

# Rôles recrutés et affectés par PEST AI uniquement (décision du fondateur, 24/11/2026) :
# une organisation ne les attribue, ne les retire ni ne modifie l'adhésion qui les porte.
# Les agents terrain font partie de la prestation PEST AI auprès de la coopérative.
PLATFORM_MANAGED_ROLES = (FIELD_AGENT,)
ORGANIZATION_ROLE_CODES = [
    code for code, _, scope, _ in SYSTEM_ROLES if scope == SCOPE_ORGANIZATION
]

# Catalogue initial (domaine identité & organisations) : (code, domaine, portée, description)
PERMISSIONS = [
    ("organization.view", "organizations", SCOPE_ORGANIZATION, "Consulter l'organisation active."),
    (
        "organization.manage",
        "organizations",
        SCOPE_ORGANIZATION,
        "Modifier les informations de l'organisation active.",
    ),
    (
        "memberships.view",
        "organizations",
        SCOPE_ORGANIZATION,
        "Consulter les membres de l'organisation active.",
    ),
    (
        "memberships.manage",
        "organizations",
        SCOPE_ORGANIZATION,
        "Inviter, suspendre, réactiver ou révoquer des membres.",
    ),
    (
        "roles.assign",
        "organizations",
        SCOPE_ORGANIZATION,
        "Attribuer ou retirer des rôles d'organisation.",
    ),
    # Domaine Producteurs (J9)
    (
        "producers.view",
        "actors",
        SCOPE_ORGANIZATION,
        "Consulter les producteurs rattachés à l'organisation.",
    ),
    (
        "producers.create",
        "actors",
        SCOPE_ORGANIZATION,
        "Enregistrer un producteur ou rattacher une fiche existante à l'organisation.",
    ),
    (
        "producers.manage",
        "actors",
        SCOPE_ORGANIZATION,
        "Modifier un producteur, ses contacts et clore son rattachement.",
    ),
    # Domaine Parcelles (J13)
    (
        "parcels.view",
        "parcels",
        SCOPE_ORGANIZATION,
        "Consulter les parcelles suivies par l'organisation.",
    ),
    (
        "parcels.create",
        "parcels",
        SCOPE_ORGANIZATION,
        "Enregistrer une parcelle et relever un nouveau contour.",
    ),
    (
        "parcels.manage",
        "parcels",
        SCOPE_ORGANIZATION,
        "Propriétaires, exploitants, unités de culture, retrait et demandes de suivi.",
    ),
    (
        "parcels.validate_geometry",
        "parcels",
        SCOPE_ORGANIZATION,
        "Confirmer ou refuser un contour signalé (D-19).",
    ),
    (
        "parcels.grant_personal_access",
        "parcels",
        SCOPE_ORGANIZATION,
        "Ouvrir à un producteur l'accès à une parcelle dans son espace personnel (D-02).",
    ),
    (
        "platform.organizations.view",
        "platform",
        SCOPE_PLATFORM,
        "Consulter toutes les organisations.",
    ),
    (
        "platform.organizations.manage",
        "platform",
        SCOPE_PLATFORM,
        "Créer, activer, suspendre ou archiver une organisation.",
    ),
]

# Permissions de portée personal (décision D-11) : accordées par un profil Producer actif
# (espace « personal »), JAMAIS par un rôle. Les conditions détaillées de chaque permission
# (accès à la parcelle, consentement…) sont vérifiées par les fonctionnalités concernées.
# Agriculture (J16) : campagnes, cycles, opérations, récoltes. Proposition à valider.
PERMISSIONS += [
    ("campaigns.view", "agriculture", SCOPE_ORGANIZATION, "Consulter les campagnes agricoles."),
    (
        "campaigns.manage",
        "agriculture",
        SCOPE_ORGANIZATION,
        "Créer, modifier et clôturer les campagnes.",
    ),
    (
        "crop_cycles.view",
        "agriculture",
        SCOPE_ORGANIZATION,
        "Consulter cycles, opérations et récoltes.",
    ),
    (
        "crop_cycles.manage",
        "agriculture",
        SCOPE_ORGANIZATION,
        "Enregistrer et modifier cycles, opérations et récoltes.",
    ),
    ("crop_cycles.confirm", "agriculture", SCOPE_ORGANIZATION, "Confirmer la culture d'un cycle."),
]

# Bilan de sol (lot 16b) : l'agronome valide ou corrige le bilan avant semis d'une parcelle.
PERMISSIONS += [
    (
        "soil.review",
        "soil",
        SCOPE_ORGANIZATION,
        "Valider ou corriger le bilan de sol avant semis d'une parcelle.",
    ),
]

# Conflits de saisie hors ligne (lot 15) : l'administrateur et le gérant tranchent.
PERMISSIONS += [
    (
        "sync.conflicts.view",
        "sync",
        SCOPE_ORGANIZATION,
        "Consulter les conflits et les saisies refusées de la synchronisation.",
    ),
    (
        "sync.conflicts.resolve",
        "sync",
        SCOPE_ORGANIZATION,
        "Trancher un conflit de saisie (garder le bureau ou appliquer le terrain).",
    ),
]

# Visites, observations, photos et pièces jointes (J21). Proposition à valider.
PERMISSIONS += [
    (
        "visits.view",
        "field_ops",
        SCOPE_ORGANIZATION,
        "Consulter les visites, observations et photos.",
    ),
    (
        "visits.create",
        "field_ops",
        SCOPE_ORGANIZATION,
        "Enregistrer une visite de terrain et ses observations.",
    ),
    (
        "files.create",
        "files",
        SCOPE_ORGANIZATION,
        "Ajouter des photos et des pièces jointes (parcelle, visite, producteur, foncier).",
    ),
]

# Diagnostics (semaine 5, proposition à valider) : demander un diagnostic sur une observation
# et en suivre la réponse. La décision reste à l'équipe agronomique PEST AI (hors rôle).
PERMISSIONS += [
    (
        "diagnostics.request",
        "diagnostics",
        SCOPE_ORGANIZATION,
        "Demander un diagnostic sur une observation photographiée.",
    ),
    (
        "diagnostics.view",
        "diagnostics",
        SCOPE_ORGANIZATION,
        "Suivre les diagnostics demandés et lire les réponses validées.",
    ),
]

PERSONAL_PERMISSIONS = [
    ("personal.parcels.register", "Enregistrer une parcelle dans son espace personnel."),
    ("personal.parcels.view", "Consulter une parcelle accessible et son historique."),
    ("personal.parcels.manage", "Modifier une parcelle accessible en gestion."),
    (
        "personal.parcels.consent_link",
        "Accepter ou refuser le suivi de sa parcelle par une organisation.",
    ),
    ("personal.crop_cycles.manage", "Gérer ses campagnes, cycles, opérations et récoltes."),
    ("personal.observations.create", "Enregistrer des observations et des photos."),
    ("personal.diagnostics.request", "Demander un diagnostic IA (consentement explicite)."),
    ("personal.diagnostics.view", "Consulter ses diagnostics validés."),
    ("personal.workspace.sync", "Synchroniser son espace personnel hors ligne."),
]
PERSONAL_PERMISSION_CODES = [code for code, _ in PERSONAL_PERMISSIONS]
# Décision du fondateur du 09/12/2026 (lot 20G) : pour l'instant, le producteur passe toujours
# par une coopérative. Il consulte, photographie, demande un diagnostic et déclare (récoltes,
# travaux, à confirmer par l'agent) ; seuls PEST AI et l'agent enregistrent ses champs,
# démarrent ses cycles et modifient ses parcelles. Les codes retirés restent au catalogue pour
# le producteur indépendant (phase 2 ou 3).
PERSONAL_WRITE_CODES = (
    "personal.parcels.register",
    "personal.parcels.manage",
    "personal.crop_cycles.manage",
)
PERSONAL_GRANTED_CODES = [c for c in PERSONAL_PERMISSION_CODES if c not in PERSONAL_WRITE_CODES]
PERMISSIONS += [
    (code, "personal", SCOPE_PERSONAL, description) for code, description in PERSONAL_PERMISSIONS
]

# Lot 28B : organisations dont les membres sont invités et se connectent par e-mail
# (ONG et autres porteuses de programmes). Mêmes types que les porteuses (apps.programs).
EMAIL_ORGANIZATION_TYPES = ("ngo", "institution", "public_agency", "company")

# Programmes d'ONG (lot 28A, D-04) : l'organisation porteuse consulte ses programmes et leurs
# participantes. Les chiffres agrégés et le détail arrivent aux lots 28B et 28C.
PERMISSIONS += [
    (
        "programs.view",
        "programs",
        SCOPE_ORGANIZATION,
        "Consulter les programmes portés par l'organisation et leurs coopératives participantes.",
    ),
    # Lot 43B2 : l'organisation porteuse ajuste les cibles et les jalons de ses indicateurs.
    (
        "programs.indicators.manage",
        "programs",
        SCOPE_ORGANIZATION,
        "Ajuster les cibles et les jalons des indicateurs d'un programme porté par l'organisation.",
    ),
    # Lot 43C : valeurs déclarées, saisies avec un justificatif et validées par une autre personne.
    (
        "programs.values.submit",
        "programs",
        SCOPE_ORGANIZATION,
        "Saisir la valeur d'un indicateur déclaré, avec sa pièce justificative.",
    ),
    (
        "programs.values.validate",
        "programs",
        SCOPE_ORGANIZATION,
        "Valider ou rejeter une valeur déclarée saisie par une autre personne.",
    ),
    # Lot 43D : rapports au bailleur (préparer, figer, exporter).
    (
        "programs.reports.manage",
        "programs",
        SCOPE_ORGANIZATION,
        "Préparer, figer et exporter les rapports au bailleur d'un programme.",
    ),
]

# Matrice rôle -> permissions. Validé par le fondateur le 23/11/2026 : le gérant de
# coopérative invite et gère les rôles comme l'administrateur, sans jamais pouvoir nommer
# ni modifier un administrateur d'organisation (contrôle dans les vues des adhésions).
# Le reste de la matrice reste une proposition technique à valider.
# Parcelles : administrateur et gérant ont tous les droits (D-02 : seuls eux accordent
# l'accès personnel). Proposition J13, à valider par le fondateur.
PARCEL_MANAGERS = [
    "parcels.view",
    "parcels.create",
    "parcels.manage",
    "parcels.validate_geometry",
    "parcels.grant_personal_access",
]

# Agriculture (proposition J16, à valider) : administrateur et gérant ont tous les droits ;
# l'agent terrain suit cycles, opérations et récoltes ; l'agronome confirme la culture ;
# le responsable de programme consulte.
AGRICULTURE_MANAGERS = [
    "campaigns.view",
    "campaigns.manage",
    "crop_cycles.view",
    "crop_cycles.manage",
    "crop_cycles.confirm",
]
AGRICULTURE_READERS = ["campaigns.view", "crop_cycles.view"]

# Terrain (J21, proposition à valider) : tous les rôles de gestion consultent ; l'agent et
# l'agronome visitent et photographient ; administrateur et gérant aussi.
FIELD_WORKERS = [
    "visits.view",
    "visits.create",
    "files.create",
    "diagnostics.request",
    "diagnostics.view",
]

ROLE_PERMISSIONS = {
    SUPER_ADMIN: ["platform.organizations.view", "platform.organizations.manage"],
    ORGANIZATION_ADMIN: [
        "organization.view",
        "organization.manage",
        "memberships.view",
        "memberships.manage",
        "roles.assign",
        "producers.view",
        "producers.create",
        "producers.manage",
        *PARCEL_MANAGERS,
        *AGRICULTURE_MANAGERS,
        *FIELD_WORKERS,
        "sync.conflicts.view",
        "sync.conflicts.resolve",
        "programs.view",
        "programs.indicators.manage",
        "programs.values.submit",
        "programs.values.validate",
        "programs.reports.manage",
    ],
    COOPERATIVE_MANAGER: [
        "organization.view",
        "memberships.view",
        "memberships.manage",
        "roles.assign",
        "producers.view",
        "producers.create",
        "producers.manage",
        *PARCEL_MANAGERS,
        *AGRICULTURE_MANAGERS,
        *FIELD_WORKERS,
        "sync.conflicts.view",
        "sync.conflicts.resolve",
    ],
    # L'agent terrain enregistre producteurs et parcelles sur le terrain (proposition, à valider).
    FIELD_AGENT: [
        "organization.view",
        "producers.view",
        "producers.create",
        "parcels.view",
        "parcels.create",
        *AGRICULTURE_READERS,
        "crop_cycles.manage",
        *FIELD_WORKERS,
    ],
    # L'agronome tranche les contours signalés (proposition J13, à valider).
    AGRONOMIST: [
        "organization.view",
        "producers.view",
        "parcels.view",
        "parcels.validate_geometry",
        *AGRICULTURE_READERS,
        "crop_cycles.confirm",
        # Décision du 09/12/2026 (lot 21B) : PEST AI et les agronomes attribués créent les
        # campagnes et y choisissent les spéculations.
        "campaigns.manage",
        *FIELD_WORKERS,
        "soil.review",
    ],
    PRODUCER: ["organization.view"],
    PROGRAM_MANAGER: [
        "organization.view",
        "programs.view",
        "programs.indicators.manage",
        "programs.values.submit",
        "programs.values.validate",
        "programs.reports.manage",
        "producers.view",
        "parcels.view",
        *AGRICULTURE_READERS,
        "visits.view",
        "diagnostics.view",
    ],
}

# Décision du fondateur du 09/12/2026 (lot 21B) : PEST AI (console) enrôle la coopérative, lui
# attribue agents et agronomes et enrôle les producteurs. L'administrateur et le gérant de la
# coopérative SUPERVISENT : ils consultent tout, exportent, suivent les délais, mais ne créent
# ni ne modifient la structure. Exception : si le contrat le permet
# (`coop_can_add_producers`), ils enregistrent eux-mêmes leurs producteurs.
# Décision du fondateur du 29/12/2026 (lot 46) : ils tiennent aussi la fiche AgroID de leurs
# parcelles comme l'agent (nom, commune, sol et eau, mesures du sol, unités, cultures et
# itinéraire). L'équipe, le contrat, les campagnes et l'enrôlement restent à PEST AI.
SUPERVISOR_ROLES = (ORGANIZATION_ADMIN, COOPERATIVE_MANAGER)
SUPERVISOR_READ_CODES = (
    "organization.view",
    "memberships.view",
    "producers.view",
    "parcels.view",
    "campaigns.view",
    "crop_cycles.view",
    "visits.view",
    "diagnostics.view",
    "sync.conflicts.view",
    "programs.view",
)
SUPERVISOR_CONTRACT_CODES = ("producers.create", "producers.manage")
SUPERVISOR_FIELD_CODES = ("parcels.create", "parcels.manage", "crop_cycles.manage")
# Lot 43B2 : ce que l'administrateur d'une organisation porteuse garde en plus.
CARRIER_SUPERVISOR_CODES = (
    "programs.indicators.manage",
    "programs.values.submit",
    "programs.values.validate",
    "programs.reports.manage",
)
