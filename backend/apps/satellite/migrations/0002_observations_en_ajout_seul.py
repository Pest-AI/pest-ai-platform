"""Observations satellite en ajout seul, garanti par PostgreSQL (ADR-0010).

Une observation ne se modifie ni ne se supprime : une valeur jugée fausse plus tard est
corrigée par une nouvelle observation, jamais par réécriture de l'historique de l'AgroID.
"""

from django.db import migrations

SQL = """
CREATE FUNCTION satellite_forbid_change() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'PEST AI : observation satellite en ajout seul (% interdite)', TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER satellite_parcel_observation_append_only
    BEFORE UPDATE OR DELETE ON satellite_parcel_observation
    FOR EACH ROW EXECUTE FUNCTION satellite_forbid_change();
"""

REVERSE_SQL = """
DROP TRIGGER IF EXISTS satellite_parcel_observation_append_only ON satellite_parcel_observation;
DROP FUNCTION IF EXISTS satellite_forbid_change();
"""


class Migration(migrations.Migration):
    dependencies = [("satellite", "0001_initial")]

    operations = [migrations.RunSQL(SQL, REVERSE_SQL)]
