"""Chiffres agrégés d'un programme pour l'organisation porteuse (lots 28B et 43A, décision D-04).

La porteuse ne reçoit que des comptages par coopérative et pour tout le programme : aucun nom,
aucun AgroID, aucune géométrie, aucune donnée individuelle. Un chiffre qui porte sur moins de
5 personnes est masqué ici, côté serveur (seuil fixé le 16/12/2026) :

- producteurs : masqué si 1 à 4 ;
- femmes et part des femmes : masquées si les femmes **ou** les hommes sont 1 à 4 (sinon la part
  révèle l'autre groupe) ;
- parcelles, AgroID, surface et visites d'une coopérative : masqués si elle compte 1 à 4
  producteurs (ils décriraient ces quelques personnes).

Rattachements : un producteur compte s'il a un lien ouvert avec la coopérative ; une parcelle,
si un lien actif et ouvert la relie à la coopérative (mêmes règles que les espaces).
"""

from __future__ import annotations

from datetime import timedelta

from django.db.models import Count, Max, Q, Sum
from django.utils import timezone

from apps.actors.models import ProducerOrganizationAssignment, Sex
from apps.field_ops.models import FieldVisit
from apps.parcels.models import LinkStatus, Parcel, ParcelOrganizationLink

THRESHOLD = 5
VISIT_DAYS = 30
# Sans visite depuis ce nombre de jours, les données d'une coopérative sont dites « anciennes ».
STALE_DAYS = 14


def small(n: int | None) -> bool:
    return n is not None and 0 < n < THRESHOLD


def count(value: int | None, hide: bool = False) -> dict:
    """Un nombre de personnes tel que la porteuse le reçoit : masqué de 1 à 4."""
    masked = hide or small(value)
    return {"value": None if masked else value, "masked": masked}


def thing(value: int | None, hide: bool) -> dict:
    """Un nombre de choses (parcelles, visites) : masqué s'il décrit moins de 5 personnes."""
    return {"value": None if hide else value, "masked": hide}


def _people(org_ids: list) -> dict:
    """Producteurs (distincts) par coopérative, avec le détail par sexe."""
    rows = (
        ProducerOrganizationAssignment.objects.filter(
            organization_id__in=org_ids, end_date__isnull=True, producer__is_archived=False
        )
        .values("organization_id")
        .annotate(
            total=Count("producer", distinct=True),
            women=Count("producer", distinct=True, filter=Q(producer__sex=Sex.FEMALE)),
            men=Count("producer", distinct=True, filter=Q(producer__sex=Sex.MALE)),
        )
    )
    return {r["organization_id"]: r for r in rows}


def _program_people(org_ids: list) -> dict:
    """Producteurs distincts du programme (inscrit dans deux coopératives : compté une fois)."""
    qs = ProducerOrganizationAssignment.objects.filter(
        organization_id__in=org_ids, end_date__isnull=True, producer__is_archived=False
    )
    return qs.aggregate(
        total=Count("producer", distinct=True),
        women=Count("producer", distinct=True, filter=Q(producer__sex=Sex.FEMALE)),
        men=Count("producer", distinct=True, filter=Q(producer__sex=Sex.MALE)),
    )


def _women(total: int, women: int, men: int) -> dict:
    hide = small(women) or small(men) or small(total)
    known = women + men
    return {
        "women": count(women, hide),
        "women_share": count(round(100 * women / known) if known else None, hide),
        # Part des producteurs dont le sexe est renseigné : un nombre, pas une personne.
        "sex_known_share": round(100 * known / total) if total else None,
    }


def _links(org_ids: list):
    return ParcelOrganizationLink.objects.filter(
        organization_id__in=org_ids,
        status=LinkStatus.ACTIVE,
        end_date__isnull=True,
        parcel__is_archived=False,
    )


def participants(program, *, now=None) -> list[dict]:
    now = now or timezone.now()
    parts = list(
        program.participations.filter(withdrawn_at__isnull=True)
        .select_related("organization")
        .prefetch_related("organization__communes")
        .order_by("organization__name")
    )
    org_ids = [p.organization_id for p in parts]
    people = _people(org_ids)
    parcels = {
        r["organization_id"]: r
        for r in _links(org_ids)
        .values("organization_id")
        .annotate(
            parcels=Count("parcel", distinct=True),
            agroid=Count("parcel", distinct=True, filter=Q(parcel__agroid__isnull=False)),
            area=Sum("parcel__current_area_m2"),
        )
    }
    since = now - timedelta(days=VISIT_DAYS)
    visits = {
        r["organization_id"]: r
        for r in FieldVisit.objects.filter(is_archived=False, organization_id__in=org_ids)
        .values("organization_id")
        .annotate(recent=Count("id", filter=Q(started_at__gte=since)), last=Max("started_at"))
    }
    rows = []
    for part in parts:
        org = part.organization
        p = people.get(org.pk, {"total": 0, "women": 0, "men": 0})
        hide = small(p["total"])
        pr = parcels.get(org.pk, {"parcels": 0, "agroid": 0, "area": None})
        v = visits.get(org.pk, {"recent": 0, "last": None})
        last = v["last"]
        if hide:
            freshness = "masked"
        elif last is None:
            freshness = "none"
        elif last < now - timedelta(days=STALE_DAYS):
            freshness = "stale"
        else:
            freshness = "fresh"
        communes = [c.name for c in org.communes.all()]
        rows.append(
            {
                "id": part.pk,
                "organization_id": org.pk,
                "name": org.name,
                "short_name": org.short_name,
                "commune": communes[0] if communes else "",
                "joined_on": part.joined_on,
                "data_sharing_level": part.data_sharing_level,
                "producers": count(p["total"]),
                **_women(p["total"], p["women"], p["men"]),
                "parcels": thing(pr["parcels"], hide),
                "agroid_parcels": thing(pr["agroid"], hide),
                "area_ha": None if hide else round(float(pr["area"] or 0) / 10_000, 1),
                "visits_30d": thing(v["recent"], hide),
                "last_visit_on": None if hide or last is None else timezone.localdate(last),
                "freshness": freshness,
            }
        )
    return rows


def overview(program, *, now=None) -> dict:
    now = now or timezone.now()
    rows = participants(program, now=now)
    org_ids = [r["organization_id"] for r in rows]
    p = _program_people(org_ids)
    links = _links(org_ids)
    parcels = links.values("parcel").distinct().count()
    agroid = links.filter(parcel__agroid__isnull=False).values("parcel").distinct().count()
    area = Parcel.objects.filter(pk__in=links.values("parcel")).aggregate(a=Sum("current_area_m2"))[
        "a"
    ]
    since = now - timedelta(days=VISIT_DAYS)
    recent = FieldVisit.objects.filter(
        is_archived=False, organization_id__in=org_ids, started_at__gte=since
    ).count()
    hide = small(p["total"])
    watch = []
    for r in rows:
        if r["freshness"] in ("stale", "none"):
            watch.append(
                {
                    "kind": "no_recent_visit" if r["freshness"] == "stale" else "no_visit",
                    "organization": r["name"],
                    "since": r["last_visit_on"],
                }
            )
    return {
        "totals": {
            "cooperatives": len(rows),
            "producers": count(p["total"]),
            **_women(p["total"], p["women"], p["men"]),
            "parcels": thing(parcels, hide),
            "agroid_parcels": thing(agroid, hide),
            "area_ha": None if hide else round(float(area or 0) / 10_000, 1),
            "visits_30d": thing(recent, hide),
        },
        "watch": watch,
        "participants": rows,
    }
