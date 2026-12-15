"""Lot 26A : niveau « agronome principal ».

Les agronomes PEST AI déjà en poste deviennent agronomes principaux : ils gardent la vue sur
toutes les coopératives qu'ils avaient. Les agronomes ajoutés ensuite ne voient que les
coopératives dont ils sont référents, sauf si la console les désigne principaux.
"""

from django.db import migrations, models


def existing_agronomists_are_principal(apps, schema_editor):
    User = apps.get_model("accounts", "User")
    Profile = apps.get_model("diagnostics", "AgronomistProfile")
    users = User.objects.filter(
        is_active=True,
        memberships__status="active",
        memberships__organization__organization_type="pest_ai",
        memberships__role_assignments__role__code="agronomist",
        memberships__role_assignments__revoked_at__isnull=True,
    ).distinct()
    for user in users:
        profile, _ = Profile.objects.get_or_create(user=user)
        if not profile.is_principal:
            profile.is_principal = True
            profile.save(update_fields=["is_principal"])


class Migration(migrations.Migration):

    dependencies = [
        ("diagnostics", "0014_conseil_vocal"),
        ("organizations", "0005_zone_et_objectifs"),
    ]

    operations = [
        migrations.AddField(
            model_name="agronomistprofile",
            name="is_principal",
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(existing_agronomists_are_principal, migrations.RunPython.noop),
    ]
