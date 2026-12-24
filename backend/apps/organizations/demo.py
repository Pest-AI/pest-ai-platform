"""Espace de démonstration commerciale (commande `seed_demo`, décision du 23/12/2026).

Crée, à partir des services métier (mêmes règles que l'application) :

- une coopérative rizicole de la Vallée (« démo ») : 40 producteurs, 40 parcelles avec AgroID,
  une campagne d'hivernage, cycles de riz, opérations, récoltes, visites avec observations,
  agenda de l'agent pour les jours qui viennent ;
- une ONG (« démo ») qui suit un programme sur cette coopérative : cadre de résultats démarré,
  valeurs déclarées et validées, rapport trimestriel figé.

Comptes de démonstration (connexion par téléphone, mot de passe `DEMO_PASSWORD`) : voir
`ACCOUNTS`. Ils ne reçoivent pas de SMS (les SMS ne vont qu'aux producteurs, et les
producteurs de démonstration n'ont pas de téléphone).

Recréer la démonstration archive d'abord les organisations marquées `is_demo` : rien n'est
supprimé, aucune vraie organisation n'est touchée.

Toutes les données sont fictives (noms, parcelles, chiffres).
"""

import random
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.core.workspace import WorkspaceContext
from apps.organizations import services as org_services
from apps.organizations.models import Organization

COOP_NAME = "Coopérative rizicole de Diamel (démo)"
NGO_NAME = "ONG Sahel Résilience (démo)"
PROGRAM_NAME = "Riz résilient Vallée du fleuve (démo)"
SEED = 2026
PRODUCERS = 40
WOMEN = 17

# (téléphone, prénom, nom, organisation, rôles)
ACCOUNTS = [
    ("+221700000101", "Fatou", "Diop", "coop", ("organization_admin", "cooperative_manager")),
    ("+221700000102", "Moussa", "Ba", "coop", ("field_agent",)),
    ("+221700000103", "Awa", "Ndiaye", "ngo", ("organization_admin", "program_manager")),
    ("+221700000104", "Cheikh", "Faye", "ngo", ("organization_admin",)),
]

FIRST_WOMEN = [
    "Aminata",
    "Coumba",
    "Fatimata",
    "Khady",
    "Mariama",
    "Penda",
    "Rokhaya",
    "Seynabou",
    "Adama",
    "Dieynaba",
    "Hawa",
    "Kadiata",
    "Maimouna",
    "Ndèye",
    "Oumou",
    "Ramata",
    "Safiétou",
]
FIRST_MEN = [
    "Abdoulaye",
    "Alassane",
    "Amadou",
    "Babacar",
    "Demba",
    "El Hadji",
    "Hamath",
    "Ibrahima",
    "Mamadou",
    "Moctar",
    "Oumar",
    "Ousmane",
    "Samba",
    "Seydou",
    "Souleymane",
    "Thierno",
    "Yaya",
    "Aliou",
    "Boubacar",
    "Djibril",
    "Malick",
    "Saliou",
    "Tidiane",
]
LAST = [
    "Sow",
    "Ba",
    "Diallo",
    "Kane",
    "Ly",
    "Sy",
    "Wane",
    "Dia",
    "Niang",
    "Tall",
    "Bâ",
    "Thiam",
    "Barry",
    "Camara",
    "Seck",
    "Ndiaye",
    "Gaye",
    "Dème",
    "Fall",
    "Mbodj",
]
VILLAGES = ["Diamel", "Ndiawara", "Guédé Village", "Donaye", "Diattar"]
VARIETIES = ["Sahel 108", "Sahel 134", "Sahel 177", "ISRIZ 10"]

# Périmètre irrigué fictif près de Podor : coin sud-ouest de la grille des parcelles.
ORIGIN = (-14.958, 16.618)  # (longitude, latitude)
M_LAT = 1 / 110_600
M_LON = 1 / 106_700


@dataclass
class Result:
    coop: Organization
    ngo: Organization
    program: object
    accounts: list
    counts: dict


# ── Outils ───────────────────────────────────────────────────────────────


def workspace(membership) -> WorkspaceContext:
    """Même contexte que celui d'une requête avec l'en-tête `X-Workspace: org:<uuid>`."""
    from apps.organizations import selectors

    roles = selectors.active_role_codes(membership)
    return WorkspaceContext(
        kind="organization",
        organization=membership.organization,
        membership=membership,
        role_codes=frozenset(roles),
        permission_codes=frozenset(
            selectors.supervised_permission_codes(membership.organization, roles)
        ),
    )


def season_start(today: date) -> date:
    """Début de la dernière campagne d'hivernage commencée (1er juillet)."""
    year = today.year if today.month >= 7 else today.year - 1
    return date(year, 7, 1)


def at(day: date, hour: int = 9, minute: int = 0) -> datetime:
    return timezone.make_aware(datetime.combine(day, time(hour, minute)))


def rectangle(col: int, row: int, width_m: float, length_m: float) -> dict:
    """Parcelle rectangulaire de la grille (GeoJSON, WGS 84)."""
    x0 = ORIGIN[0] + col * 130 * M_LON
    y0 = ORIGIN[1] + row * 170 * M_LAT
    x1, y1 = x0 + width_m * M_LON, y0 + length_m * M_LAT
    ring = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
    return {"type": "Polygon", "coordinates": [[[round(x, 7), round(y, 7)] for x, y in ring]]}


def tiny_pdf(title: str) -> bytes:
    """Pièce justificative fictive (PDF d'une page)."""
    text = title.replace("(", "").replace(")", "")[:80]
    stream = f"BT /F1 14 Tf 60 760 Td ({text}) Tj ET".encode("latin-1", "replace")
    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R "
        b"/Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for i, body in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n".encode() + body + b"\nendobj\n"
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return bytes(out)


# ── Comptes et organisations ─────────────────────────────────────────────


def ensure_account(phone, first_name, last_name, password) -> User:
    user = User.objects.filter(phone_number=phone).first()
    if user is None:
        user = User.objects.create_user(
            phone_number=phone, password=password, first_name=first_name, last_name=last_name
        )
    else:
        user.first_name, user.last_name, user.is_active = first_name, last_name, True
        user.set_password(password)
        user.save()
    return user


def join(org, user, roles, by):
    membership = org_services.invite_member(
        organization=org, user=user, invited_by=by, role_codes=roles
    )
    return org_services.accept_invitation(membership=membership, user=user)


def archive_previous(by) -> int:
    """Archive les organisations de démonstration encore ouvertes. Renvoie leur nombre."""
    from apps.parcels import services as parcels
    from apps.parcels.models import Parcel

    count = 0
    for org in Organization.objects.filter(is_demo=True, is_archived=False):
        # Parcelles retirées : elles ne chevauchent plus celles de la nouvelle démonstration.
        for parcel in (
            Parcel.objects.filter(organization_links__organization=org)
            .exclude(status="retired")
            .distinct()
        ):
            parcels.retire_parcel(parcel, by=by, reason="Démonstration recréée (seed_demo).")
        org_services.archive_organization(
            organization=org, archived_by=by, reason="Démonstration recréée (seed_demo)."
        )
        count += 1
    return count


def _contract(coop, by, start):
    from apps.contracts import services as contracts
    from apps.contracts.models import Offer, OfferStatus

    offer = Offer.objects.filter(code="demonstration").first()
    if offer is None or offer.status != OfferStatus.ACTIVE:
        offer = contracts.save_offer(
            by=by,
            offer=offer,
            code="demonstration",
            name="Démonstration",
            description="Offre réservée aux espaces de démonstration (seed_demo).",
            status=OfferStatus.ACTIVE,
            max_producers=200,
            max_agents=5,
        )
    return contracts.sign_contract(
        organization=coop,
        offer=offer,
        start_date=start,
        end_date=start + timedelta(days=729),
        by=by,
    )


# ── Coopérative ──────────────────────────────────────────────────────────


def build_coop(coop, manager_ws, agent_ws, rng, today) -> dict:
    from apps.actors import services as actors
    from apps.agenda import services as agenda
    from apps.agriculture import services as agri
    from apps.agriculture.models import Crop, CropCycleStatus, CropVariety
    from apps.field_ops import services as field
    from apps.parcels import services as parcels
    from apps.parcels.models import ParcelOrganizationLink

    manager, agent = manager_ws.membership.user, agent_ws.membership.user
    start = season_start(today)
    rice = Crop.objects.get(code="rice")
    varieties = list(CropVariety.objects.filter(crop=rice, name__in=VARIETIES, is_active=True))

    campaign = agri.create_campaign(
        workspace=manager_ws,
        by=manager,
        season_type="rainy",
        year=start.year,
        start_date=start,
        end_date=date(start.year, 12, 31),
        status="active",
        crops=["rice"],
    )

    women = set(rng.sample(range(PRODUCERS), WOMEN))
    used = set()
    producers, cycles, harvested = [], [], 0
    visits = observations = 0
    for i in range(PRODUCERS):
        while True:
            first = rng.choice(FIRST_WOMEN if i in women else FIRST_MEN)
            last = rng.choice(LAST)
            if (first, last) not in used:
                used.add((first, last))
                break
        producer = actors.register_producer(
            organization=coop,
            registered_by=manager,
            start_date=start - timedelta(days=rng.randint(20, 60)),
            confirm_new=True,
            section=rng.choice(VILLAGES),
            first_name=first,
            last_name=last,
            sex="female" if i in women else "male",
            birth_year=rng.randint(1958, 2001),
            locality_text=rng.choice(VILLAGES),
            household_size=rng.randint(4, 14),
        )
        producers.append(producer)

        width, length = rng.choice([80, 100, 120]), rng.choice([60, 90, 110, 140])
        parcel = parcels.create_parcel(
            by=agent,
            organization=coop,
            local_name=f"Casier {chr(65 + i // 8)}{i % 8 + 1}",
            geometry=rectangle(i % 8, i // 8, width, length),
            capture_method="gps_walk",
            gps_accuracy_m=Decimal("3.5"),
        )
        # Parcelle enregistrée avant la campagne (et non le jour de la création de la démo) : les
        # indicateurs par période la comptent dès le premier trimestre.
        ParcelOrganizationLink.objects.filter(parcel=parcel, organization=coop).update(
            start_date=start - timedelta(days=15)
        )
        parcels.assign_operator(
            parcel,
            producer,
            by=manager,
            role="primary",
            start_date=start - timedelta(days=15),
            arrangement_type="owner_operated",
            recorded_by_organization=coop,
        )

        sowing = start + timedelta(days=rng.randint(10, 35))
        cycle = agri.create_crop_cycle(
            workspace=manager_ws,
            by=manager,
            parcel_id=parcel.pk,
            declared_crop=rice,
            campaign_id=campaign.pk,
            variety=rng.choice(varieties) if varieties else None,
            operator_id=producer.pk,
            status=CropCycleStatus.IN_PROGRESS,
            sowing_date=sowing,
            expected_harvest_date=sowing + timedelta(days=120),
        )
        cycles.append(cycle)
        for kind, offset, product in (
            ("land_preparation", -12, ""),
            ("sowing", 0, ""),
            ("fertilization", 21, "DAP 18-46-0"),
            ("weeding", 30, ""),
            ("fertilization", 45, "Urée 46 %"),
        ):
            day = sowing + timedelta(days=offset)
            if day <= today and rng.random() > 0.08:
                agri.record_operation(
                    cycle,
                    workspace=agent_ws,
                    by=agent,
                    operation_type=kind,
                    performed_date=day,
                    product_text=product,
                )

        # Visites de conseil (passées) et observations.
        for v, offset in enumerate((25, 55, 85)):
            day = sowing + timedelta(days=offset + rng.randint(-3, 3))
            if day >= today or (v == 2 and rng.random() < 0.4):
                continue
            obs = []
            roll = rng.random()
            if roll < 0.18:
                obs.append(
                    {
                        "observation_type": "plant_health",
                        "severity": rng.choice(["low", "medium"]),
                        "symptoms": ["leaf_spots", "yellowing"],
                        "affected_share": "10_25",
                        "description": "Taches losangiques sur les feuilles, à surveiller.",
                    }
                )
            elif roll < 0.30:
                obs.append(
                    {
                        "observation_type": "plant_health",
                        "severity": "medium",
                        "symptoms": ["insects_seen", "drying"],
                        "affected_share": "lt_10",
                        "description": "Quelques talles desséchées (foreurs des tiges).",
                    }
                )
            elif roll < 0.40:
                obs.append(
                    {
                        "observation_type": "crop_status",
                        "symptoms": ["weeds"],
                        "description": "Enherbement au bord du casier.",
                    }
                )
            field.record_visit(
                workspace=agent_ws,
                by=agent,
                parcel=parcel,
                crop_cycle=cycle,
                started_at=at(day, rng.choice([8, 9, 10, 15, 16])),
                general_condition=rng.choices(["good", "average", "poor"], [6, 3, 1])[0],
                notes="",
                observations=obs,
            )
            visits += 1
            observations += len(obs)

        # Visite récente (moins de 30 jours) : bilan après récolte, préparation de la saison.
        if rng.random() < 0.55:
            day = today - timedelta(days=rng.randint(2, 26))
            if day > sowing + timedelta(days=90):
                field.record_visit(
                    workspace=agent_ws,
                    by=agent,
                    parcel=parcel,
                    started_at=at(day, rng.choice([8, 9, 10, 15])),
                    general_condition=rng.choices(["good", "average"], [3, 1])[0],
                    notes="Bilan de campagne avec le producteur ; besoins pour la contre-saison.",
                )
                visits += 1

        # Récolte, si le cycle est arrivé à terme.
        harvest_day = sowing + timedelta(days=118 + rng.randint(0, 10))
        if harvest_day <= today and rng.random() > 0.1:
            area_m2 = Decimal(width * length)
            yield_t_ha = Decimal(str(round(rng.uniform(4.8, 7.4), 2)))
            agri.record_harvest(
                cycle,
                workspace=agent_ws,
                by=agent,
                harvest_date=harvest_day,
                quantity_kg=(yield_t_ha * area_m2 / 10).quantize(Decimal("1")),
                harvested_area_m2=area_m2,
                measurement_method="weighed",
            )
            agri.update_crop_cycle(
                cycle,
                workspace=manager_ws,
                by=manager,
                status=CropCycleStatus.HARVESTED,
                harvest_end_date=harvest_day,
            )
            harvested += 1

    # Agenda de l'agent : les jours qui viennent.
    upcoming = 0
    for d in range(1, 8):
        day = today + timedelta(days=d)
        if day.weekday() == 6:
            continue
        for slot, hour in enumerate((9, 11, 16)):
            if slot == 2 and rng.random() < 0.5:
                continue
            pick = rng.randrange(PRODUCERS)
            cycle = cycles[pick]
            agenda.create(
                organization=coop,
                agent=agent,
                parcel=cycle.parcel,
                kind="visit" if slot < 2 else rng.choice(["training", "soil", "meeting"]),
                title="" if slot < 2 else "Animation de groupe",
                starts_at=at(day, hour),
                duration_minutes=60,
            )
            upcoming += 1

    return {
        "producers": len(producers),
        "women": WOMEN,
        "parcels": len(cycles),
        "visits": visits,
        "observations": observations,
        "harvests": harvested,
        "agenda": upcoming,
        "campaign": campaign,
    }


# ── ONG et programme ─────────────────────────────────────────────────────


FRAMEWORK = [
    # (indicateur, culture, valeur de départ, cible)
    ("crop-yield", "rice", Decimal("4.6"), Decimal("6.0")),
    ("production", None, Decimal("0"), Decimal("320")),
    ("producers-supported", None, Decimal("0"), Decimal("40")),
    ("agroid-parcels", None, Decimal("0"), Decimal("40")),
    ("advisory-visits", None, Decimal("0"), Decimal("240")),
    ("training-sessions", None, Decimal("0"), Decimal("16")),
    ("producers-trained", None, Decimal("0"), Decimal("40")),
]
DECLARED = {
    # Valeurs trimestrielles déclarées par l'ONG : sessions, (femmes, hommes) formés.
    "training-sessions": [4, 3, 3, 2],
    "producers-trained": [(9, 13), (6, 9), (5, 8), (4, 6)],
}


def build_program(ngo, coop, manager_ws, validator, rng, today) -> dict:
    from apps.monitoring import reports
    from apps.monitoring import services as monitoring
    from apps.programs import services as programs

    manager = manager_ws.membership.user
    start = season_start(today)
    program = programs.create_program(
        by=manager,
        organization=ngo,
        name=PROGRAM_NAME,
        zone="Département de Podor",
        start_date=start,
        end_date=date(start.year + 2, 6, 30),
    )
    programs.add_participant(program, by=manager, organization=coop)
    items = monitoring.set_framework(
        program,
        by=manager,
        items=[{"indicator": code, "crop": crop} for code, crop, _b, _t in FRAMEWORK],
    )
    wanted = {code: (b, t) for code, _c, b, t in FRAMEWORK}
    for pi in items:
        baseline, target = wanted[pi.indicator.code]
        monitoring.update_indicator(
            pi,
            by=manager,
            baseline_value=baseline,
            baseline_date=start,
            baseline_source="Enquête de démarrage auprès des producteurs (fictive).",
            target_value=target,
        )
    program = monitoring.start_monitoring(program, by=manager)
    # Recharge les indicateurs : leur programme porte maintenant la date de démarrage.
    items = list(
        program.indicators.filter(retired_at__isnull=True).select_related(
            "indicator", "crop", "program"
        )
    )

    submitted = 0
    for pi in items:
        series = DECLARED.get(pi.indicator.code)
        if not series:
            continue
        for k, row in enumerate(monitoring.declared_periods(pi, today)):
            if row["period_end"] >= today or k >= len(series):
                break
            value = series[k]
            people = isinstance(value, tuple)
            total = sum(value) if people else value
            v = monitoring.submit_value(
                pi,
                by=manager,
                workspace=manager_ws,
                period_start=row["period_start"],
                value=Decimal(total),
                women=value[0] if people else None,
                men=value[1] if people else None,
                comment="Feuilles de présence des sessions (fictives).",
                files=[(tiny_pdf(f"Feuille de presence - {pi.code}"), "feuille-de-presence.pdf")],
            )
            monitoring.validate_value(v, by=validator)
            submitted += 1
    monitoring.compute_program(program)

    # Rapport trimestriel figé : dernier trimestre complet du programme.
    report = None
    q_end = start + timedelta(days=91)
    while q_end + timedelta(days=92) < today:
        q_end += timedelta(days=92)
    quarter_start = date(q_end.year, ((q_end.month - 1) // 3) * 3 + 1, 1)
    quarter_end = date(
        quarter_start.year + (quarter_start.month + 2) // 12, (quarter_start.month + 2) % 12 + 1, 1
    ) - timedelta(days=1)
    if quarter_end < today and quarter_start >= start:
        report = reports.create_report(
            program,
            by=manager,
            title=f"Rapport trimestriel ({quarter_start:%m/%Y} à {quarter_end:%m/%Y})",
            donor="Bailleur fictif (démonstration)",
            period_start=quarter_start,
            period_end=quarter_end,
        )
        reports.update_report(
            report,
            by=manager,
            summary=(
                "La campagne d'hivernage s'est bien déroulée sur le périmètre de Diamel. "
                "Les visites de conseil ont permis de détecter tôt les attaques de pyriculariose."
            ),
            context=(
                "Programme d'appui à la riziculture irriguée dans le département de Podor, "
                "avec la Coopérative rizicole de Diamel (données fictives)."
            ),
            activities=(
                "Visites de conseil sur toutes les parcelles, sessions de formation sur la "
                "fertilisation fractionnée et la gestion de l'eau, suivi des récoltes."
            ),
            difficulties="Retards d'approvisionnement en urée sur deux villages.",
            next_steps="Préparer la contre-saison chaude et former les producteurs au stockage.",
        )
        report = reports.freeze(report, by=manager)
    return {"program": program, "declared_values": submitted, "report": report}


# ── Ensemble ─────────────────────────────────────────────────────────────


@transaction.atomic
def build(*, password: str, today: date | None = None) -> Result:
    today = today or timezone.localdate()
    rng = random.Random(SEED)  # noqa: S311 (données fictives, pas de sécurité)
    users = {
        phone: ensure_account(phone, first, last, password)
        for phone, first, last, _org, _roles in ACCOUNTS
    }
    author = users[ACCOUNTS[0][0]]
    archived = archive_previous(author)

    start = season_start(today)
    coop = org_services.create_organization(
        created_by=author,
        name=COOP_NAME,
        short_name="CR Diamel",
        organization_type="cooperative",
        status="active",
        member_number_prefix="DML",
    )
    ngo = org_services.create_organization(
        created_by=author,
        name=NGO_NAME,
        short_name="Sahel Résilience",
        organization_type="ngo",
        status="active",
    )
    Organization.objects.filter(pk__in=[coop.pk, ngo.pk]).update(is_demo=True)
    coop.is_demo = ngo.is_demo = True

    memberships = {}
    for phone, _first, _last, which, roles in ACCOUNTS:
        org = coop if which == "coop" else ngo
        memberships[phone] = join(org, users[phone], roles, author)

    _contract(coop, author, start)
    ws = {phone: workspace(m) for phone, m in memberships.items()}
    counts = build_coop(coop, ws[ACCOUNTS[0][0]], ws[ACCOUNTS[1][0]], rng, today)
    prog = build_program(ngo, coop, ws[ACCOUNTS[2][0]], users[ACCOUNTS[3][0]], rng, today)
    counts.pop("campaign", None)
    counts.update(
        declared_values=prog["declared_values"],
        report=bool(prog["report"]),
        archived=archived,
    )
    accounts = [
        (phone, f"{first} {last}", "coopérative" if which == "coop" else "ONG", ", ".join(roles))
        for phone, first, last, which, roles in ACCOUNTS
    ]
    return Result(coop=coop, ngo=ngo, program=prog["program"], accounts=accounts, counts=counts)
