"""Lot 47 : comptes de Déthié et d'Ibrahima avec fonction, programme de lancement 2027,
fiches complètes, tâches en binôme et rappels par e-mail."""

import datetime as dt

import pytest
from django.core import mail
from django.utils import timezone
from rest_framework.test import APIClient

from apps.diagnostics.models import AgronomistProfile
from apps.organizations.models import Organization, OrganizationMembership
from apps.organizations.tests import test_agents as agents
from apps.workplan import starter as ST
from apps.workplan.models import AgronomyTask, CropAssignment, TaskStatus
from apps.workplan.services import send_reminders

pytestmark = pytest.mark.django_db
super_admin = agents.super_admin  # fixture partagée
CREATE = "/api/v1/platform/agronomists/"
TASKS = "/api/v1/agronomy/tasks/"


def as_user(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture(autouse=True)
def _email(settings):
    settings.EMAIL_DELIVERY = "console"
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.WEB_APP_URL = "https://app.pestai.africa"


@pytest.fixture
def pest_ai(make_org):
    return make_org("PEST AI", organization_type=Organization.OrganizationType.PEST_AI)


def create(console, org, phone, first, programme, **extra):
    body = {
        "organization": str(org.pk),
        "phone_number": phone,
        "first_name": first,
        "last_name": "Test",
        "email": f"{first.lower()}@pestai.africa",
        "programme": programme,
        **extra,
    }
    return console.post(CREATE, body, format="json")


@pytest.mark.parametrize("pack", [ST.SCIENCE, ST.OPERATIONS])
def test_programme_bien_forme(pack):
    rows = ST.lines(pack)
    assert len({r.key for r in rows}) == len(rows)
    assert min(r.start_on for r in rows) == dt.date(2027, 1, 2)
    for r in rows:
        assert r.due_on >= r.start_on
        assert r.due_on.weekday() < 5, r.title  # échéance en semaine
        assert r.objective and r.deliverable and len(r.steps) >= 3, r.title
        assert r.effort_days > 0
    # Décaler le début décale toutes les dates.
    later = ST.lines(pack, dt.date(2027, 1, 9))
    assert [r.start_on for r in later] == [r.start_on + dt.timedelta(days=7) for r in rows]


def test_le_riz_passe_en_premier():
    rice = {r.kind: r for r in ST.lines(ST.SCIENCE) if r.crop == "rice"}
    # Campagne type de contre-saison chaude prête vers le 15 janvier.
    assert rice["reference_campaign"].due_on <= dt.date(2027, 1, 15)
    assert rice["calendar"].priority == "high" and rice["reference_campaign"].with_founder


def test_creation_avec_fonction_et_programme(super_admin, pest_ai):
    console = as_user(super_admin)
    r = create(
        console,
        pest_ai,
        "+221770000471",
        "Ibrahima",
        ST.OPERATIONS,
        title=ST.PACKS[ST.OPERATIONS]["title"],
        is_principal=True,
    )
    assert r.status_code == 201, r.json()
    body = r.json()
    rows = ST.lines(ST.OPERATIONS)
    assert body["programme_tasks"] == len(rows)
    assert body["invitation_email"] == "sent"
    ibrahima = OrganizationMembership.objects.get(pk=body["id"]).user
    profile = AgronomistProfile.objects.get(user=ibrahima)
    assert profile.is_principal and profile.title == "Agronome principal, opérations terrain"
    tasks = AgronomyTask.objects.filter(assignee=ibrahima)
    assert tasks.count() == len(rows)
    # Fiche complète, binôme avec la personne qui crée le compte.
    targeting = tasks.get(plan_step="ops:ciblage")
    assert targeting.companion == super_admin and targeting.priority == "high"
    assert targeting.objective and targeting.deliverable and targeting.sources
    assert all(step["done"] is False for step in targeting.steps)
    assert tasks.get(plan_step="prise-en-main").companion is None
    assert {a.crop.code for a in CropAssignment.objects.filter(owner=ibrahima)} == {
        "onion",
        "chili",
    }

    # Déthié ensuite : le riz, le maïs et la tomate ; Ibrahima les relit, et l'inverse.
    r = create(console, pest_ai, "+221770000472", "Dethie", ST.SCIENCE, is_principal=True)
    assert r.status_code == 201, r.json()
    dethie = OrganizationMembership.objects.get(pk=r.json()["id"]).user
    current = {a.crop.code: a for a in CropAssignment.objects.filter(ended_at__isnull=True)}
    assert current["rice"].owner == dethie and current["rice"].reviewer == ibrahima
    assert current["onion"].reviewer == dethie and current["chili"].reviewer == dethie

    # Rejouer le programme ne crée rien de plus.
    again = console.post(
        "/api/v1/agronomy/programmes/apply/",
        {"person": str(dethie.pk), "programme": ST.SCIENCE},
        format="json",
    )
    assert again.status_code == 201 and again.json()["created"] == 0
    assert len(again.json()["skipped"]) == len(ST.lines(ST.SCIENCE))


def test_programme_reserve_a_l_equipe_pest_ai(super_admin, make_org):
    coop = make_org("Coopérative de Diama")
    r = create(as_user(super_admin), coop, "+221770000473", "Awa", ST.SCIENCE)
    assert r.status_code == 400 and "organization" in r.json()
    assert not AgronomyTask.objects.exists()


def test_liste_des_programmes_console(super_admin, make_user):
    rows = as_user(super_admin).get("/api/v1/agronomy/programmes/").json()
    assert [p["code"] for p in rows] == [ST.SCIENCE, ST.OPERATIONS]
    assert rows[0]["owned_crops"] == ["maize", "rice", "tomato"]


def test_etapes_binome_et_agenda(super_admin, pest_ai):
    console = as_user(super_admin)
    r = create(console, pest_ai, "+221770000474", "Ibrahima", ST.OPERATIONS)
    membership = OrganizationMembership.objects.get(pk=r.json()["id"])
    # Il a activé son compte et accepté l'affectation.
    membership.status = OrganizationMembership.Status.ACTIVE
    membership.joined_at = timezone.now()
    membership.save(update_fields=["status", "joined_at"])
    ibrahima = membership.user
    task = AgronomyTask.objects.get(assignee=ibrahima, plan_step="ops:ciblage")
    # Il coche la première étape : la tâche est commencée.
    ticked = as_user(ibrahima).post(
        f"{TASKS}{task.pk}/steps/", {"index": 0, "done": True}, format="json"
    )
    assert ticked.status_code == 200, ticked.json()
    assert ticked.json()["steps"][0]["done"] and ticked.json()["status"] == "in_progress"
    bad = as_user(ibrahima).post(
        f"{TASKS}{task.pk}/steps/", {"index": 99, "done": True}, format="json"
    )
    assert bad.status_code == 400
    # Thierno voit les tâches en binôme dans « ses » tâches, pas les autres.
    mine = {t["id"] for t in console.get(TASKS, {"assignee": "me"}).json()}
    assert str(task.pk) in mine
    assert str(AgronomyTask.objects.get(assignee=ibrahima, plan_step="ops:plan-agents").pk) not in (
        mine
    )


def test_rappels_un_e_mail_par_jour_et_binome(super_admin, pest_ai):
    console = as_user(super_admin)
    r = create(console, pest_ai, "+221770000475", "Ibrahima", ST.OPERATIONS)
    ibrahima = OrganizationMembership.objects.get(pk=r.json()["id"]).user
    super_admin.email = "thierno@pestai.africa"
    super_admin.save(update_fields=["email"])
    mail.outbox.clear()
    # Lundi 4 janvier : plusieurs tâches commencent, une seule échéance demain (prise en main
    # le 4 : déjà due aujourd'hui, pas demain).
    sent = send_reminders(dt.date(2027, 1, 4))
    assert sent >= 3
    to = sorted(m.to[0] for m in mail.outbox)
    assert to == ["ibrahima@pestai.africa", "thierno@pestai.africa"]  # un e-mail chacun
    ibrahima_mail = next(m for m in mail.outbox if m.to == ["ibrahima@pestai.africa"])
    assert "Cibler les coopératives pilotes" in ibrahima_mail.body
    assert "/agronome/programme" in ibrahima_mail.body
    thierno_mail = next(m for m in mail.outbox if m.to == ["thierno@pestai.africa"])
    assert "/admin/programme?personne=me" in thierno_mail.body
    assert "Tester l'application terrain" not in thierno_mail.body  # pas en binôme
    # Rien de nouveau le même jour.
    mail.outbox.clear()
    assert send_reminders(dt.date(2027, 1, 4)) == 0 and mail.outbox == []
    # La veille de l'échéance du ciblage (vendredi 8) : « Échéance demain ».
    send_reminders(dt.date(2027, 1, 7))
    assert any("Échéance demain" in m.body for m in mail.outbox)
    assert AgronomyTask.objects.filter(
        assignee=ibrahima, status=TaskStatus.TODO, plan_step="ops:ciblage"
    ).exists()


def test_pas_de_rappel_avant_7_heures(super_admin, pest_ai):
    create(as_user(super_admin), pest_ai, "+221770000476", "Ibrahima", ST.OPERATIONS)
    early = timezone.make_aware(dt.datetime(2027, 1, 4, 6, 45))
    assert send_reminders(now=early) == 0
    late = timezone.make_aware(dt.datetime(2027, 1, 4, 7, 15))
    assert send_reminders(now=late) > 0


def test_un_seul_e_mail_a_la_creation_avec_le_programme(super_admin, pest_ai):
    mail.outbox.clear()
    r = create(
        as_user(super_admin),
        pest_ai,
        "+221770000477",
        "Dethie",
        ST.SCIENCE,
        title="Agronome principal, agronomie et science",
    )
    assert r.status_code == 201, r.json()
    [message] = mail.outbox  # l'invitation présente le programme : pas de second e-mail
    assert "Fonction : Agronome principal, agronomie et science" in message.body
    assert "Programme : Agronomie et science : 27 tâches" in message.body
    assert "samedi 2 janvier 2027" in message.body


def test_e_mail_quand_le_programme_est_confie_plus_tard(super_admin, pest_ai):
    console = as_user(super_admin)
    r = create(console, pest_ai, "+221770000478", "Ibrahima", "")
    ibrahima = OrganizationMembership.objects.get(pk=r.json()["id"]).user
    mail.outbox.clear()
    r = console.post(
        "/api/v1/agronomy/programmes/apply/",
        {"person": str(ibrahima.pk), "programme": ST.OPERATIONS},
        format="json",
    )
    assert r.status_code == 201
    [message] = mail.outbox
    assert "programme de lancement est prêt" in message.subject
    assert "Cibler les coopératives pilotes" in message.body


def test_e_mail_pour_une_nouvelle_tache(super_admin, pest_ai):
    console = as_user(super_admin)
    r = create(console, pest_ai, "+221770000479", "Ibrahima", "")
    ibrahima = OrganizationMembership.objects.get(pk=r.json()["id"]).user
    mail.outbox.clear()
    r = console.post(
        TASKS,
        {
            "title": "Visiter la coopérative de Diama",
            "assignee": str(ibrahima.pk),
            "kind": "operations",
            "start_on": "2027-01-11",
            "due_on": "2027-01-12",
            "effort_days": "1",
        },
        format="json",
    )
    assert r.status_code == 201, r.json()
    [message] = mail.outbox
    assert "nouvelle tâche" in message.subject and "Visiter la coopérative" in message.subject
    assert "/agronome/programme/" in message.body
