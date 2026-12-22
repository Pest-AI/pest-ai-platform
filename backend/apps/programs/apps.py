from django.apps import AppConfig


class ProgramsConfig(AppConfig):
    """Programmes d'ONG (lot 28A, décision D-04) : PEST AI crée dans la console le programme
    d'une organisation porteuse (ONG, bailleur, institution) et y inscrit des coopératives.
    L'organisation porteuse ne voit que des chiffres agrégés, sauf si une coopérative autorise
    le détail (lot 28C)."""

    name = "apps.programs"
    label = "programs"
    verbose_name = "Programmes"
