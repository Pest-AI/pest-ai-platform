"""Lot 49 : les 5 offres présentées sur le site public, chargées dans le catalogue de la console.

Depuis le 29/12/2026, la plateforme fait foi : le site lit les offres publiées
(`public/offers/`). Les prix restent dans la console (contrats), jamais sur le site.
Une offre déjà présente (même code) n'est pas écrasée : seuls ses champs vides sont remplis.
"""

from __future__ import annotations

# fmt: off
OFFERS = [
    {
        "code": "pilote", "brand": "Tool", "name": "Pilote", "sort_order": 10,
        "audience": "Toute organisation qui découvre PEST AI",
        "pitch": "Une campagne sur vos propres producteurs pour voir PEST AI fonctionner, "
                 "avant de vous engager plus loin.",
        "outcomes": [
            "Des parcelles identifiées et mesurées dès le début de la campagne",
            "La campagne suivie jusqu'à la récolte pesée",
            "Un bilan chiffré pour décider de la suite",
        ],
        "features": [
            "Cadrage : zone, cultures, producteurs, indicateurs",
            "Enrôlement des producteurs et AgroID de chaque parcelle",
            "Console Web OS et application des agents",
            "Diagnostic par photo validé par un agronome",
            "Suivi des visites, des étapes et des récoltes",
            "Rapport de fin de campagne",
        ],
        "terms": [
            ["Durée", "Une campagne"],
            ["Mise en place", "Formation des agents incluse"],
            ["Ensuite", "Passage à Bennoo, Dimbali ou Mbay"],
        ],
        "highlight": "Recommandé pour commencer",
        "duration_seasons": 1, "services": ["diagnostic_ai", "itineraries"],
    },
    {
        "code": "cooperative", "brand": "Bennoo", "name": "Coopérative", "sort_order": 20,
        "audience": "Coopératives et unions de producteurs",
        "pitch": "Le registre, la campagne et la production de tous vos membres, saison après "
                 "saison, dans un seul outil.",
        "outcomes": [
            "Un registre à jour des membres et des parcelles",
            "Une production connue avant la récolte",
            "Des chiffres à montrer aux acheteurs et à la banque",
        ],
        "features": [
            "Registre des membres et AgroID de toutes les parcelles",
            "Itinéraires techniques et suivi des étapes",
            "Application des agents, même hors connexion",
            "Diagnostic par photo et conseils aux producteurs",
            "Production attendue et pesée, parcelle par parcelle",
            "Carte des parcelles et rapports exportables",
        ],
        "terms": [
            ["Durée", "Par campagne, renouvelable"],
            ["Mise en place", "Enrôlement et formation des agents"],
            ["Accès", "Console, app agents, app producteurs"],
        ],
        "services": ["diagnostic_ai", "itineraries", "producer_app"],
    },
    {
        "code": "programme", "brand": "Dimbali", "name": "Programme", "sort_order": 30,
        "audience": "ONG, projets de développement et institutions",
        "pitch": "Plusieurs coopératives suivies dans un même programme, avec des indicateurs "
                 "et des rapports pour le bailleur.",
        "outcomes": [
            "Des indicateurs calculés depuis le terrain, pas déclarés",
            "Des rapports bailleurs prêts, que vous pouvez défendre",
            "Une vue de chaque coopérative du programme",
        ],
        "features": [
            "Espace programme et cadre de résultats",
            "Toutes les fonctions de l'offre Coopérative",
            "Indicateurs consolidés (producteurs, femmes, parcelles)",
            "Rapports figés, exportables en PDF et en Excel",
            "Données séparées par organisation, petits effectifs masqués",
            "Accès pour le bailleur et les partenaires",
        ],
        "terms": [
            ["Durée", "La durée du programme"],
            ["Mise en place", "Cadrage des indicateurs avec votre équipe"],
            ["Budget", "S'intègre dans le budget du projet"],
        ],
        "services": ["diagnostic_ai", "itineraries", "producer_app"],
    },
    {
        "code": "agro-industrie", "brand": "Mbay", "name": "Agro-industrie", "sort_order": 40,
        "audience": "Rizeries, transformateurs, exportateurs, sociétés semencières",
        "pitch": "Vos producteurs sous contrat suivis sur le terrain, la production estimée "
                 "avant la récolte et l'origine de vos achats tracée.",
        "outcomes": [
            "Des volumes prévus pour planifier l'usine et la logistique",
            "Des producteurs sous contrat suivis visite après visite",
            "L'origine de chaque achat rattachée à des parcelles",
        ],
        "features": [
            "Registre des producteurs et des parcelles sous contrat",
            "Application terrain pour vos agents",
            "Estimation de la production par parcelle et par zone",
            "Diagnostic par photo validé par des agronomes",
            "Récoltes pesées et historique des traitements",
            "Accès pour vos coopératives et vos banques partenaires",
        ],
        "terms": [
            ["Durée", "Par campagne, renouvelable"],
            ["Mise en place", "Enrôlement du bassin d'approvisionnement"],
            ["Option", "Intégrations avec vos logiciels"],
        ],
        "services": ["diagnostic_ai"],
        "is_available": False,
    },
    {
        "code": "financement", "brand": "Kóolute", "name": "Financement (SFA)", "sort_order": 50,
        "audience": "Banques, IMF et assureurs agricoles",
        "pitch": "Le score de fiabilité SFA et des dossiers vérifiables sur les producteurs et "
                 "les coopératives que vous financez ou assurez.",
        "outcomes": [
            "Des décisions de crédit appuyées sur le terrain",
            "Un portefeuille agricole suivi en continu",
            "Des sinistres instruits avec la météo et les constats",
        ],
        "features": [
            "Score SFA expliqué et historisé",
            "Portefeuille agricole par coopérative",
            "Dossiers de crédit documentés",
            "Appui à l'instruction des sinistres",
            "Partage des données avec l'accord du producteur",
            "Exports pour vos outils internes",
        ],
        "terms": [
            ["Durée", "Licence annuelle ou par dossier"],
            ["Mise en place", "Paramétrage avec vos équipes risques"],
            ["Données", "Partagées avec consentement"],
        ],
        "services": [],
        "is_available": False,
    },
]
# fmt: on


def load_catalog(offer_model) -> int:
    """Crée les offres manquantes, complète les champs vides des offres déjà là. Renvoie le
    nombre d'offres créées."""
    created = 0
    for row in OFFERS:
        data = {**row, "on_website": True}
        code = data.pop("code")
        offer = offer_model.objects.filter(code=code).first()
        if offer is None:
            offer_model.objects.create(code=code, description=data["pitch"], **data)
            created += 1
            continue
        changed = []
        for key, value in data.items():
            if key in ("services", "duration_seasons", "is_available"):
                continue  # réglages de l'offre existante : on n'y touche pas
            if getattr(offer, key) in ("", [], None) or key in ("on_website", "sort_order"):
                setattr(offer, key, value)
                changed.append(key)
        if changed:
            offer.save(update_fields=changed)
    return created
