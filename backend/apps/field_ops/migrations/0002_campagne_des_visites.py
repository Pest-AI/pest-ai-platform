"""Visites et observations rattachées à une campagne agricole (30/11).

La campagne d'un fait de terrain est celle de son cycle de culture, sinon la campagne de
l'organisation qui couvre sa date (en cours d'abord, puis la plus récente). Les visites et
observations déjà enregistrées sont rattachées par la même règle ; rien n'est supprimé.
Une observation ne peut viser qu'une campagne de son propre espace (clé composite).
"""

import django.db.models.deletion
from django.db import migrations, models
from django.db.models import Q

from apps.core.models import space_foreign_key_sql


def _campaign_for(Campaign, organization_id, day, cycle):
    if cycle is not None and cycle.campaign_id:
        return cycle.campaign_id
    candidates = Campaign.objects.filter(
        organization_id=organization_id,
        personal_producer__isnull=True,
        is_archived=False,
        start_date__lte=day,
    ).filter(Q(end_date__isnull=True) | Q(end_date__gte=day))
    best = candidates.filter(status="active").order_by("-start_date").first()
    best = best or candidates.order_by("-start_date").first()
    return best.pk if best else None


def attach_existing(apps, schema_editor):
    Campaign = apps.get_model("agriculture", "AgriculturalCampaign")
    Visit = apps.get_model("field_ops", "FieldVisit")
    Observation = apps.get_model("field_ops", "Observation")
    for visit in Visit.objects.select_related("crop_cycle").iterator():
        campaign = _campaign_for(
            Campaign, visit.organization_id, visit.started_at.date(), visit.crop_cycle
        )
        if campaign:
            Visit.objects.filter(pk=visit.pk).update(campaign_id=campaign)
    for obs in Observation.objects.filter(organization__isnull=False).select_related("crop_cycle"):
        campaign = _campaign_for(
            Campaign, obs.organization_id, obs.observed_at.date(), obs.crop_cycle
        )
        if campaign:
            Observation.objects.filter(pk=obs.pk).update(campaign_id=campaign)


class Migration(migrations.Migration):

    dependencies = [
        ("agriculture", "0003_semence_et_precedent"),
        ("field_ops", "0001_visites_et_observations"),
    ]

    operations = [
        migrations.AddField(
            model_name="fieldvisit",
            name="campaign",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="visits",
                to="agriculture.agriculturalcampaign",
            ),
        ),
        migrations.AddField(
            model_name="observation",
            name="campaign",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="observations",
                to="agriculture.agriculturalcampaign",
            ),
        ),
        migrations.RunSQL(
            *space_foreign_key_sql("field_ops_observation", "campaign_id", "agriculture_campaign")
        ),
        migrations.RunPython(attach_existing, migrations.RunPython.noop),
    ]
