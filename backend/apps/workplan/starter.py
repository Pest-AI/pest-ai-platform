"""Lot 47 : programme de lancement 2027 des agronomes principaux (décision du 29/12/2026, Thierno).

Deux programmes, confiés à la création du compte (ou plus tard depuis la console) :

- **Agronomie et science** (Déthié) : le référentiel du riz d'abord, pour que la campagne type
  de contre-saison chaude soit publiée vers le 15 janvier (les semis commencent mi-février ;
  l'enrôlement ouvre 35 jours avant), puis le maïs et la tomate ; relecture de l'oignon et du
  piment.
- **Opérations terrain** (Ibrahima) : en binôme avec Thierno, ciblage et rencontre des
  coopératives, agents terrain, ouverture et enrôlement, point terrain chaque lundi ; puis le
  référentiel de l'oignon et du piment ; relecture du riz, du maïs et de la tomate.

Chaque tâche est une fiche complète : objectif, étapes à cocher, résultat attendu, sources, page
où travailler. Les dates partent du 2 janvier 2027 et se décalent si l'on choisit un autre
début. Un programme s'applique une seule fois par ligne : le rejouer ne crée que ce qui manque.
"""

from __future__ import annotations

import datetime as dt
from dataclasses import dataclass
from decimal import Decimal

from apps.workplan.models import Priority, TaskKind

CODE = "lancement-2027"
START = dt.date(2027, 1, 2)

SCIENCE = "science"
OPERATIONS = "operations"

PACK_CHOICES = [(SCIENCE, "Agronomie et science"), (OPERATIONS, "Opérations terrain")]

PACKS = {
    SCIENCE: {
        "label": "Agronomie et science",
        "title": "Agronome principal, agronomie et science",
        "description": "Référentiel du riz d'abord (campagne type de contre-saison chaude vers "
        "le 15 janvier), puis maïs et tomate ; relecture de l'oignon et du piment.",
    },
    OPERATIONS: {
        "label": "Opérations terrain",
        "title": "Agronome principal, opérations terrain",
        "description": "En binôme avec la direction : coopératives pilotes, agents terrain, "
        "enrôlement, point terrain du lundi ; puis référentiel de l'oignon et du piment ; "
        "relecture du riz, du maïs et de la tomate.",
    },
}

SOURCES = (
    "Fiches techniques et calendrier de campagne de la SAED ; publications de l'ISRA (et "
    "d'AfricaRice pour le riz) ; DRDR de Saint-Louis et de Matam ; votre expérience du terrain. "
    "Notez la source de chaque chiffre."
)

CROP_NAMES = {
    "rice": "riz",
    "maize": "maïs",
    "tomato": "tomate",
    "onion": "oignon",
    "chili": "piment",
}
# Article devant le nom : « du riz », « de la tomate », « de l'oignon ».
OF_CROP = {
    "rice": "du riz",
    "maize": "du maïs",
    "tomato": "de la tomate",
    "onion": "de l'oignon",
    "chili": "du piment",
}
# « pour le riz », « pour la tomate », « pour l'oignon ».
THE_CROP = {
    "rice": "le riz",
    "maize": "le maïs",
    "tomato": "la tomate",
    "onion": "l'oignon",
    "chili": "le piment",
}
SEASON = {
    "rice": "contre-saison chaude 2027",
    "maize": "hivernage 2027",
    "tomato": "contre-saison froide 2027-2028",
    "onion": "contre-saison froide 2027-2028",
    "chili": "contre-saison froide 2027-2028",
}
FREQUENT = {
    "rice": "pyriculariose, panachure jaune, foreurs de tige, oiseaux granivores, toxicité "
    "ferreuse, salinité",
    "maize": "chenille légionnaire d'automne, foreurs de tige, striure, helminthosporiose",
    "tomato": "Tuta absoluta, aleurodes et virus des feuilles jaunes en cuillère, flétrissement "
    "bactérien, alternariose, mildiou, nématodes",
    "onion": "thrips, mildiou, alternariose, pourriture du bulbe",
    "chili": "mouches des fruits, acariens, pucerons et viroses, anthracnose, flétrissement",
}


@dataclass(frozen=True)
class Line:
    key: str
    kind: str
    crop: str | None
    start_on: dt.date
    due_on: dt.date
    effort: str
    title: str
    objective: str
    steps: tuple[str, ...]
    deliverable: str
    sources: str = ""
    link: str = ""
    priority: str = Priority.NORMAL
    with_founder: bool = False
    role: str = ""  # "owner" (responsable de la culture), "reviewer" ou vide

    @property
    def effort_days(self) -> Decimal:
        return Decimal(self.effort)


def day_maker(shift: dt.timedelta):
    """`d(mois, jour)` : une date du programme de 2027, décalée si le début change."""

    def d(month: int, day: int) -> dt.date:
        return dt.date(2027, month, day) + shift

    return d


# ── Fiches du référentiel, par type de travail ───────────────────────────────


def volet(kind: str, crop: str, start: dt.date, due: dt.date, effort: str, **kw) -> Line:
    of, the = OF_CROP[crop], THE_CROP[crop]
    season = SEASON[crop]
    urgent = crop == "rice"
    lead = (
        "Urgent : la contre-saison chaude commence en février et ce travail ouvre l'enrôlement "
        "des coopératives. "
        if urgent and kind in (TaskKind.CALENDAR, TaskKind.ITINERARY, TaskKind.REFERENCE_CAMPAIGN)
        else ""
    )
    if kind == TaskKind.VARIETIES:
        spec = dict(
            title=f"Variétés {of} : confirmer la liste de la Vallée",
            objective="Les agents et les coopératives choisissent la variété de chaque parcelle "
            "dans cette liste. Une variété fausse ou manquante fausse le calendrier, le "
            "rendement attendu et les conseils.",
            steps=(
                f"Ouvrez la page des variétés filtrée sur {the} (bouton « Travailler ici »).",
                "Pour chaque variété proposée, vérifiez le nom, la durée du cycle en jours, les "
                "saisons où elle est cultivée et son usage.",
                "Validez les variétés justes, corrigez les autres, retirez celles qui ne sont "
                "pas cultivées dans la Vallée.",
                "Ajoutez les variétés courantes dans la Vallée qui manquent.",
                "Indiquez la source de chaque correction.",
            ),
            deliverable=f"La liste des variétés {of} est validée : plus aucune variété « "
            "proposée » en attente.",
            link=f"/connaissances/varietes?culture={crop}",
        )
    elif kind == TaskKind.KNOWLEDGE:
        spec = dict(
            title=f"Fiches maladies et ravageurs {of} : relire et valider",
            objective="Ces fiches servent au diagnostic : PEST AI reconnaît le problème sur la "
            "photo, puis donne la conduite à tenir de la fiche. Une fiche fausse, c'est un "
            "mauvais conseil au producteur.",
            steps=(
                f"Ouvrez les fiches {of} (bouton « Travailler ici »), puis la file « À valider ».",
                f"Commencez par les problèmes les plus fréquents dans la Vallée : "
                f"{FREQUENT[crop]}.",
                "Pour chaque fiche, vérifiez le nom, les symptômes, les photos, les conditions "
                "favorables et la gravité.",
                "Vérifiez la conduite à tenir : d'abord les gestes sans produit chimique, puis "
                "les produits, seulement s'ils sont homologués sur la culture.",
                "Validez la fiche juste, ou corrigez-la puis validez-la.",
                "Notez les fiches qui manquent et créez les plus importantes.",
            ),
            deliverable=f"Les fiches {of} sont validées ; les fiches à créer sont notées dans "
            "le compte rendu.",
            link="/connaissances/a-valider",
        )
    elif kind == TaskKind.PRODUCTS:
        spec = dict(
            title=f"Produits homologués pour {the} : vérifier la liste",
            objective="PEST AI ne conseille un produit que s'il est homologué sur la culture. "
            "Sans liste vérifiée, aucun produit n'est recommandé.",
            steps=(
                f"Ouvrez le catalogue des produits filtré sur {the}.",
                "Pour chaque produit : matière active, dose, délai avant récolte, cibles.",
                "Vérifiez qu'il figure sur la liste du Comité sahélien des pesticides pour "
                "cette culture ; retirez ou signalez les autres.",
                "Notez les produits courants chez les distributeurs qui manquent au catalogue "
                "et transmettez-les à Thierno.",
            ),
            deliverable=f"La liste des produits {of} est vérifiée et les manques sont " "transmis.",
            sources="Liste des pesticides homologués du Comité sahélien des pesticides (CSP), "
            "étiquettes des produits, distributeurs de la zone.",
            link=f"/connaissances/produits?culture={crop}",
        )
    elif kind == TaskKind.SOIL:
        salt = " ; attention à la salinité dans le Delta" if crop == "rice" else ""
        spec = dict(
            title=f"Sol pour {the} : seuils d'analyse et doses d'amendement",
            objective="Quand un agent ou un gérant saisit une mesure du sol, PEST AI compare "
            "chaque valeur à ces seuils et propose une dose d'amendement ou de fumure.",
            steps=(
                "Ouvrez les seuils du sol (bouton « Travailler ici »).",
                f"Pour {the}, renseignez ou vérifiez les seuils : pH, conductivité "
                f"(salinité), matière organique, azote, phosphore, potassium{salt}.",
                "Ouvrez ensuite les doses d'amendement : fumure de fond, urée, DAP ou NPK, "
                "amendements, avec la dose par hectare et le moment de l'apport.",
                "Validez chaque ligne et indiquez la source.",
            ),
            deliverable=f"Seuils et doses {of} validés.",
            link=f"/connaissances/seuils-sol?culture={crop}",
        )
    elif kind == TaskKind.ITINERARY:
        spec = dict(
            title=f"Itinéraire technique {of} ({season}) : renseigner et valider",
            objective=lead + "L'itinéraire donne à l'agent les étapes datées de chaque "
            "parcelle depuis le semis. Il sert au suivi (étapes cochées, retards signalés) et "
            "aux conseils du producteur.",
            steps=(
                f"Ouvrez les itinéraires {of}, zone Vallée, saison {season}.",
                "Listez les étapes dans l'ordre : préparation du sol, pépinière ou semis, "
                "repiquage, fertilisation, irrigation, désherbage, traitements, récolte.",
                "Pour chaque étape : le jour par rapport au semis, la dose, le conseil donné au "
                "producteur.",
                "Vérifiez la cohérence avec le calendrier cultural et la durée du cycle des "
                "variétés.",
                "Validez l'itinéraire. Faites ensuite les autres saisons si le temps le permet.",
            ),
            deliverable=f"L'itinéraire {of} est validé pour la {season}.",
            link=f"/connaissances/itineraires?culture={crop}",
        )
    elif kind == TaskKind.CALENDAR:
        spec = dict(
            title=f"Calendrier cultural {of} ({season}) : renseigner et valider",
            objective=lead + "Le calendrier fixe les fenêtres de semis, de repiquage et de "
            "récolte. La plateforme s'en sert pour proposer les campagnes aux coopératives : "
            "sans calendrier validé, aucune campagne n'est proposée dans la zone.",
            steps=(
                f"Ouvrez les calendriers culturaux {of}.",
                f"Pour la {season} : début et fin des semis (ou de la pépinière), du repiquage "
                "et de la récolte.",
                "Comparez avec le calendrier de campagne de la SAED et avec ce que vous voyez "
                "sur le terrain cette année.",
                "Validez le calendrier et notez la source.",
                "Faites ensuite les autres saisons où la culture est pratiquée.",
            ),
            deliverable=f"Le calendrier {of} est validé, d'abord pour la {season}.",
            link=f"/connaissances/calendriers?culture={crop}",
        )
    elif kind == TaskKind.YIELD:
        spec = dict(
            title=f"Rendement de référence {of} : renseigner et valider",
            objective="Le rendement de référence sert à estimer la production de chaque "
            "parcelle (rendement × surface), corrigée ensuite par les récoltes réelles.",
            steps=(
                f"Ouvrez les rendements de référence {of}.",
                "Renseignez le rendement attendu en t/ha, par saison et par niveau de conduite "
                "(faible, moyen, bon).",
                "Indiquez la source : statistiques de la campagne passée, ISRA, observations.",
                "Validez.",
            ),
            deliverable=f"Le rendement de référence {of} est validé.",
            link=f"/connaissances/rendements?culture={crop}",
        )
    elif kind == TaskKind.REFERENCE_CAMPAIGN:
        spec = dict(
            title=f"Campagne type {of} ({season}) : préparer avec Thierno",
            objective=lead + "La campagne type est le modèle que chaque coopérative reprend "
            "pour créer sa campagne : saison, dates, étapes, itinéraire validé. L'enrôlement "
            "ouvre 35 jours avant le début des semis.",
            steps=(
                f"Vérifiez que le calendrier et l'itinéraire {of} sont validés.",
                "Fixez avec Thierno la saison, l'année, la date de début, la fenêtre de semis "
                "et la date de fin.",
                "Proposez les objectifs par coopérative : producteurs, parcelles, surface.",
                "Thierno publie la campagne type dans la console (Organisations → Campagnes "
                "types) ; relisez-la une fois publiée.",
            ),
            deliverable=f"La campagne type {of} ({season}) est publiée et relue.",
            link=f"/connaissances/calendriers?culture={crop}",
            with_founder=True,
        )
    elif kind == TaskKind.REVIEW:
        spec = dict(
            title=f"Relecture croisée {of} : relire tout le référentiel",
            objective="Un deuxième regard avant que le référentiel serve aux coopératives.",
            steps=(
                f"Relisez les variétés, les fiches maladies et ravageurs, les produits, le "
                f"sol, l'itinéraire, le calendrier, le rendement et la campagne type {of}.",
                "Notez chaque remarque avec la page concernée.",
                "Échangez avec l'agronome responsable de la culture sur les points importants.",
                "Terminez la tâche en mettant vos remarques dans le compte rendu.",
            ),
            deliverable=f"Remarques transmises ; le référentiel {of} est prêt.",
            link=f"/agronome/cultures/{crop}",
        )
    else:  # pragma: no cover - garde-fou
        raise ValueError(kind)
    spec.setdefault("sources", SOURCES)
    if urgent and kind != TaskKind.REVIEW:
        kw.setdefault("priority", Priority.HIGH)
    return Line(
        key=f"{crop}:{kind}",
        kind=kind,
        crop=crop,
        start_on=start,
        due_on=due,
        effort=effort,
        role="reviewer" if kind == TaskKind.REVIEW else "owner",
        **{**spec, **kw},
    )


def welcome(d) -> Line:
    return Line(
        key="prise-en-main",
        kind=TaskKind.OTHER,
        crop=None,
        start_on=d(1, 2),
        due_on=d(1, 4),
        effort="0.5",
        title="Prendre en main votre espace PEST AI",
        objective="Être à l'aise avec votre espace avant le démarrage : votre agenda, vos "
        "tâches, les référentiels et les diagnostics.",
        steps=(
            "Activez votre compte avec le lien reçu par e-mail, puis connectez-vous avec votre "
            "adresse e-mail.",
            "Ouvrez « Mon agenda » : vos tâches y sont rangées par jour, par semaine et par mois.",
            "Ouvrez chaque tâche de la première semaine et lisez ses étapes.",
            "Faites le tour des menus : À faire, Mes coopératives, Diagnostics, Référentiels.",
            "Notez ce qui n'est pas clair ou ne marche pas.",
        ),
        deliverable="Un message à Thierno : espace pris en main, avec vos questions ou les "
        "blocages rencontrés.",
        link="/agronome/programme",
    )


# ── Programme « Agronomie et science » ──────────────────────────────────────


def science_lines(d) -> list[Line]:
    K = TaskKind
    return [
        welcome(d),
        # Riz d'abord : la campagne type de contre-saison chaude doit sortir vers le 15 janvier.
        volet(K.VARIETIES, "rice", d(1, 4), d(1, 6), "1"),
        volet(K.CALENDAR, "rice", d(1, 4), d(1, 8), "1.5"),
        volet(K.ITINERARY, "rice", d(1, 6), d(1, 13), "2.5"),
        volet(K.YIELD, "rice", d(1, 11), d(1, 13), "0.5"),
        volet(K.REFERENCE_CAMPAIGN, "rice", d(1, 13), d(1, 15), "1"),
        volet(K.KNOWLEDGE, "rice", d(1, 18), d(1, 29), "3"),
        volet(K.PRODUCTS, "rice", d(1, 25), d(1, 29), "1"),
        volet(K.SOIL, "rice", d(1, 25), d(1, 29), "1"),
        # Maïs.
        volet(K.VARIETIES, "maize", d(2, 1), d(2, 3), "1"),
        volet(K.KNOWLEDGE, "maize", d(2, 4), d(2, 12), "2"),
        volet(K.PRODUCTS, "maize", d(2, 15), d(2, 19), "0.5"),
        volet(K.SOIL, "maize", d(2, 15), d(2, 19), "0.5"),
        volet(K.ITINERARY, "maize", d(2, 15), d(2, 26), "2"),
        volet(K.CALENDAR, "maize", d(2, 22), d(2, 26), "1"),
        volet(K.YIELD, "maize", d(2, 22), d(2, 26), "0.5"),
        volet(K.REFERENCE_CAMPAIGN, "maize", d(3, 1), d(3, 5), "1"),
        # Tomate.
        volet(K.VARIETIES, "tomato", d(3, 1), d(3, 3), "1"),
        volet(K.KNOWLEDGE, "tomato", d(3, 4), d(3, 12), "3"),
        volet(K.PRODUCTS, "tomato", d(3, 15), d(3, 19), "1"),
        volet(K.SOIL, "tomato", d(3, 15), d(3, 19), "1"),
        volet(K.ITINERARY, "tomato", d(3, 15), d(3, 26), "2.5"),
        volet(K.CALENDAR, "tomato", d(3, 22), d(3, 26), "1.5"),
        volet(K.YIELD, "tomato", d(3, 29), d(3, 31), "0.5"),
        volet(K.REFERENCE_CAMPAIGN, "tomato", d(3, 29), d(4, 2), "1.5"),
        # Relectures du travail d'Ibrahima.
        volet(K.REVIEW, "onion", d(3, 15), d(3, 19), "1"),
        volet(K.REVIEW, "chili", d(4, 12), d(4, 16), "1"),
    ]


# ── Programme « Opérations terrain » ────────────────────────────────────────


def ops(key, start, due, effort, title, objective, steps, deliverable, **kw) -> Line:
    return Line(
        key=f"ops:{key}",
        kind=TaskKind.OPERATIONS,
        crop=None,
        start_on=start,
        due_on=due,
        effort=effort,
        title=title,
        objective=objective,
        steps=tuple(steps),
        deliverable=deliverable,
        **kw,
    )


def mondays(first: dt.date, count: int) -> list[dt.date]:
    return [first + dt.timedelta(weeks=i) for i in range(count)]


def operations_lines(d) -> list[Line]:
    K, H = TaskKind, Priority.HIGH
    weekly = [
        ops(
            f"point-{monday.isoformat()}",
            monday,
            monday + dt.timedelta(days=1),
            "0.5",
            f"Point terrain de la semaine du {monday.day} {MONTHS[monday.month]}",
            "Décider chaque lundi des priorités de la semaine sur le terrain.",
            [
                "Ouvrez « À faire » : diagnostics sans réponse, demandes d'aide, cycles en "
                "retard.",
                "Regardez les alertes satellite de vos coopératives.",
                "Choisissez les visites prioritaires de la semaine et prévenez les agents.",
                "Envoyez à Thierno trois lignes : ce qui va, ce qui bloque, les visites prévues.",
            ],
            "Visites de la semaine décidées ; point envoyé à Thierno.",
            link="/agronome",
        )
        for monday in mondays(d(2, 1), 9)
    ]
    return [
        welcome(d),
        ops(
            "app-terrain",
            d(1, 4),
            d(1, 8),
            "1",
            "Tester l'application terrain comme un agent",
            "Vous formerez les agents et répondrez à leurs questions : il faut connaître chaque "
            "écran de l'application terrain.",
            [
                "Demandez à Thierno un compte agent de démonstration (jamais sur une vraie "
                "coopérative).",
                "Enrôlez deux producteurs fictifs : identité, téléphone, photo.",
                "Créez leurs parcelles : contour GPS, culture, AgroID.",
                "Saisissez une mesure du sol et faites un diagnostic avec une photo.",
                "Testez sans réseau, puis la synchronisation au retour du réseau.",
                "Notez chaque blocage avec une capture d'écran.",
            ],
            "La liste des blocages et des questions, envoyée à Thierno.",
            sources="Guide de l'application terrain ; Thierno.",
        ),
        ops(
            "ciblage",
            d(1, 4),
            d(1, 8),
            "1.5",
            "Cibler les coopératives pilotes de la contre-saison chaude",
            "Choisir, avec Thierno, les coopératives à approcher en premier : celles qui sèment "
            "en contre-saison chaude et peuvent démarrer en janvier.",
            [
                "Partez de la base des coopératives de la DRDR et de vos contacts.",
                "Pour chaque coopérative, remplissez une fiche : nom, commune, président et "
                "gérant avec leurs téléphones, nombre de membres, surface aménagée, cultures "
                "prévues en contre-saison chaude.",
                "Notez la date de semis prévue et l'état de la préparation : crédit, redevance "
                "d'eau, intrants, travail du sol.",
                "Notez les besoins exprimés et l'usage du téléphone par les producteurs.",
                "Classez les coopératives : prêtes en janvier, plus tard, pas cette saison.",
                "Passez la liste en revue avec Thierno et retenez les 6 à 10 premières à "
                "rencontrer.",
            ],
            "La liste priorisée des coopératives cibles, validée avec Thierno, avec une fiche "
            "par coopérative.",
            sources="Base des coopératives de la DRDR ; SAED (périmètres, programme de la "
            "campagne) ; vos contacts terrain.",
            priority=H,
            with_founder=True,
        ),
        ops(
            "rendez-vous",
            d(1, 6),
            d(1, 22),
            "4",
            "Rencontrer les coopératives avec Thierno",
            "Convaincre les coopératives cibles de démarrer la contre-saison chaude avec PEST "
            "AI. Thierno présente l'offre et le contrat ; vous apportez la connaissance du "
            "terrain.",
            [
                "Avec Thierno, fixez les rendez-vous dans l'ordre de la liste priorisée.",
                "Avant chaque visite, relisez la fiche de la coopérative : surfaces, cultures, "
                "date de semis, besoins.",
                "Pendant la visite, montrez concrètement le suivi des parcelles, le diagnostic "
                "par photo et les conseils au producteur.",
                "Notez les questions, les objections et les personnes clés : gérant, président, "
                "futur agent terrain.",
                "Le jour même, écrivez un compte rendu : intérêt, prochaine étape, date.",
                "Relancez avec Thierno les coopératives qui hésitent.",
            ],
            "Un compte rendu par rendez-vous et la liste des coopératives qui signent.",
            priority=H,
            with_founder=True,
        ),
        ops(
            "plan-agents",
            d(1, 11),
            d(1, 15),
            "1",
            "Planifier les agents terrain",
            "Chaque coopérative accompagnée a un agent terrain : il enrôle les producteurs, "
            "relève les parcelles et fait les visites.",
            [
                "Pour chaque coopérative qui avance, prévoyez un agent : salarié de PEST AI ou "
                "membre de la coopérative.",
                "Définissez le profil : sait lire et écrire, utilise un smartphone, connaît les "
                "producteurs, disponible pendant la campagne.",
                "Proposez des noms avec la coopérative.",
                "Listez le matériel : téléphone ou tablette, batterie externe, kit de mesure du "
                "sol.",
            ],
            "Le plan des agents (un nom, une coopérative et le matériel pour chacun), envoyé à "
            "Thierno.",
        ),
        ops(
            "formation-agents",
            d(1, 18),
            d(1, 29),
            "2",
            "Former les agents terrain",
            "Les agents doivent être autonomes avant l'enrôlement : un agent mal formé, ce sont "
            "des parcelles fausses pour toute la campagne.",
            [
                "Faites créer les comptes des agents dans la console par Thierno et vérifiez "
                "qu'ils ont reçu leur code d'activation.",
                "Préparez une demi-journée de formation par groupe : activation du compte, "
                "enrôlement d'un producteur, contour de la parcelle, AgroID, mesure du sol, "
                "diagnostic, travail sans réseau.",
                "Faites pratiquer chaque agent sur un producteur réel, avec son accord.",
                "Vérifiez dans la plateforme que les enregistrements sont justes.",
                "Laissez à chaque agent votre numéro et le guide de l'application.",
            ],
            "Agents formés, comptes actifs, un premier producteur enregistré correctement par "
            "chacun.",
            priority=H,
        ),
        ops(
            "listes-terrain",
            d(1, 18),
            d(1, 29),
            "1",
            "Vérifier les listes du terrain",
            "Les agents choisissent dans des listes : types de sol, modes d'irrigation, "
            "origine des semences, distributeurs. Elles doivent correspondre à ce qu'on trouve "
            "dans la Vallée.",
            [
                "Ouvrez les référentiels et passez en revue les types de sol, les modes "
                "d'irrigation et les sources de semences.",
                "Corrigez ou complétez avec les mots utilisés sur le terrain.",
                "Listez les distributeurs d'intrants et de produits phytosanitaires de vos "
                "zones, avec leurs contacts.",
                "Transmettez la liste des distributeurs à Thierno pour la liste des produits "
                "homologués.",
            ],
            "Listes corrigées ; liste des distributeurs transmise à Thierno.",
            link="/connaissances",
        ),
        ops(
            "ouverture",
            d(1, 18),
            d(2, 5),
            "2",
            "Ouvrir les coopératives signées et lancer l'enrôlement",
            "Dès qu'un contrat est signé, la coopérative doit démarrer vite : l'enrôlement dure "
            "21 jours et doit finir avant la fin des semis.",
            [
                "Avec Thierno, ouvrez la coopérative dans la console : fiche complète, gérant "
                "invité, contrat rattaché.",
                "Faites affecter l'agent terrain et l'agronome référent (vous ou Déthié).",
                "Créez la campagne de contre-saison chaude à partir de la campagne type du riz.",
                "Fixez les objectifs : nombre de producteurs, de parcelles et surface.",
                "Lancez l'enrôlement sur place avec l'agent et le gérant.",
            ],
            "Chaque coopérative signée a sa campagne ouverte, son agent et son enrôlement "
            "lancé.",
            link="/agronome/cooperatives",
            priority=H,
            with_founder=True,
        ),
        ops(
            "suivi-enrolement",
            d(2, 1),
            d(2, 26),
            "2",
            "Suivre l'enrôlement des coopératives",
            "Atteindre les objectifs de producteurs et de parcelles avant la fin des semis.",
            [
                "Deux fois par semaine, ouvrez « Mes coopératives » : producteurs, parcelles et "
                "AgroID face aux objectifs.",
                "Appelez l'agent et le gérant des coopératives en retard ; trouvez la cause "
                "(réseau, matériel, disponibilité).",
                "Allez sur place quand un agent bloque.",
                "Signalez à Thierno toute coopérative qui ne finira pas à temps.",
            ],
            "Enrôlement terminé dans chaque coopérative, ou plan de rattrapage décidé avec "
            "Thierno.",
            link="/agronome/cooperatives",
            priority=H,
        ),
        *weekly,
        ops(
            "bilan",
            d(3, 29),
            d(4, 2),
            "1",
            "Bilan du lancement avec Thierno",
            "Tirer les leçons du lancement avant la campagne d'hivernage.",
            [
                "Rassemblez les chiffres : coopératives, producteurs, parcelles, diagnostics, "
                "visites.",
                "Listez ce qui a bien marché et ce qui a bloqué : terrain, application, "
                "organisation.",
                "Recueillez l'avis de deux gérants et de deux agents.",
                "Proposez à Thierno les changements pour l'hivernage.",
            ],
            "Un bilan d'une page partagé avec Thierno.",
            with_founder=True,
        ),
        # Relecture du riz dès qu'il est prêt.
        volet(K.REVIEW, "rice", d(2, 1), d(2, 5), "1"),
        # Oignon : étalé, les opérations passent d'abord.
        volet(K.VARIETIES, "onion", d(2, 1), d(2, 5), "1"),
        volet(K.KNOWLEDGE, "onion", d(2, 8), d(2, 19), "3"),
        volet(K.PRODUCTS, "onion", d(2, 22), d(2, 26), "1"),
        volet(K.SOIL, "onion", d(2, 22), d(2, 26), "1"),
        volet(K.ITINERARY, "onion", d(2, 22), d(3, 5), "2.5"),
        volet(K.CALENDAR, "onion", d(3, 1), d(3, 5), "1.5"),
        volet(K.YIELD, "onion", d(3, 8), d(3, 12), "0.5"),
        volet(K.REFERENCE_CAMPAIGN, "onion", d(3, 8), d(3, 12), "1.5"),
        volet(K.REVIEW, "maize", d(3, 8), d(3, 12), "1"),
        # Piment.
        volet(K.VARIETIES, "chili", d(3, 15), d(3, 17), "1"),
        volet(K.KNOWLEDGE, "chili", d(3, 15), d(3, 26), "2"),
        volet(K.PRODUCTS, "chili", d(3, 29), d(4, 2), "0.5"),
        volet(K.SOIL, "chili", d(3, 29), d(4, 2), "0.5"),
        volet(K.ITINERARY, "chili", d(3, 29), d(4, 9), "2"),
        volet(K.CALENDAR, "chili", d(4, 5), d(4, 9), "1"),
        volet(K.YIELD, "chili", d(4, 5), d(4, 9), "0.5"),
        volet(K.REFERENCE_CAMPAIGN, "chili", d(4, 5), d(4, 9), "1"),
        volet(K.REVIEW, "tomato", d(4, 5), d(4, 9), "1"),
    ]


MONTHS = {
    1: "janvier",
    2: "février",
    3: "mars",
    4: "avril",
    5: "mai",
    6: "juin",
    7: "juillet",
    8: "août",
    9: "septembre",
    10: "octobre",
    11: "novembre",
    12: "décembre",
}


def lines(pack: str, start: dt.date = START) -> list[Line]:
    """Lignes du programme ; les dates se décalent si le début n'est pas le 2 janvier 2027."""
    build = {SCIENCE: science_lines, OPERATIONS: operations_lines}[pack]
    return build(day_maker(start - START))
