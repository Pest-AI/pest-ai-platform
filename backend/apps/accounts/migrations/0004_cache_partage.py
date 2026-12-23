"""Table du cache partagé en base (sécurité, 23/12/2026).

Les limites de tentatives (connexion, code PIN, activation, mot de passe oublié) comptaient
dans la mémoire de chaque processus : avec 2 processus, la limite réelle doublait. Le cache
`pestai_cache` est commun à tous les processus, instances et tâches planifiées.
La table n'est créée que si elle manque : relancée, la migration ne change rien.
"""

from django.core.management.commands.createcachetable import Command
from django.db import migrations

TABLE = "pestai_cache"  # même nom que CACHES["default"]["LOCATION"] (config/settings/base.py)


def create(apps, schema_editor):
    # Créée quel que soit le cache configuré (les tests gardent un cache en mémoire) ;
    # rien n'est fait si la table existe déjà.
    command = Command()
    command.verbosity = 0
    command.create_table(schema_editor.connection.alias, TABLE, dry_run=False)


class Migration(migrations.Migration):
    dependencies = [("accounts", "0003_code_pin")]

    operations = [migrations.RunPython(create, migrations.RunPython.noop)]
