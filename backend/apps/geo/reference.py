"""Communes de la Vallée du Fleuve Sénégal (référentiel officiel, recensement 2023).

Source : vie-publique.sn, pages des départements (découpage et populations du recensement
2023), consultées le 02/12/2026. Secteur = délégation de la SAED (proposé, à valider).
"""

REGIONS = {"saint-louis": "Saint-Louis", "matam": "Matam", "tambacounda": "Tambacounda"}

# département : (région, secteur, [(commune, arrondissement)])
DEPARTMENTS = {
    "Dagana": (
        "saint-louis",
        "delta",
        [
            ("Bokhol", "Mbane"),
            ("Dagana", ""),
            ("Diama", "Ndiaye"),
            ("Gaé", "Mbane"),
            ("Mbane", "Mbane"),
            ("Ndombo Sandjiry", "Mbane"),
            ("Ngnith", "Ndiaye"),
            ("Richard Toll", ""),
            ("Ronkh", "Ndiaye"),
            ("Ross-Béthio", "Ndiaye"),
            ("Rosso", "Ndiaye"),
        ],
    ),
    "Saint-Louis": (
        "saint-louis",
        "delta",
        [
            ("Fass Ngom", "Rao"),
            ("Gandon", "Rao"),
            ("Mpal", "Rao"),
            ("Ndiébène Gandiole", "Rao"),
            ("Saint-Louis", ""),
        ],
    ),
    "Podor": (
        "saint-louis",
        "podor",
        [
            ("Aéré Lao", "Cas Cas"),
            ("Bodé Lao", "Cas Cas"),
            ("Boké Dialloubé", "Saldé"),
            ("Démette", "Gamadji Saré"),
            ("Dodel", "Gamadji Saré"),
            ("Doumga Lao", "Cas Cas"),
            ("Fanaye", "Thilé Boubacar"),
            ("Galoya Toucouleur", "Saldé"),
            ("Gamadji Saré", "Gamadji Saré"),
            ("Golléré", "Cas Cas"),
            ("Guédé Chantier", "Gamadji Saré"),
            ("Guédé Village", "Gamadji Saré"),
            ("Madina Diathbé", "Cas Cas"),
            ("Mbolo Birane", "Saldé"),
            ("Mboumba", "Cas Cas"),
            ("Méry", "Cas Cas"),
            ("Ndiayène Peindao", "Thilé Boubacar"),
            ("Ndioum", ""),
            ("Niandane", "Thilé Boubacar"),
            ("Pété", "Saldé"),
            ("Podor", ""),
            ("Walaldé", "Cas Cas"),
        ],
    ),
    "Matam": (
        "matam",
        "matam",
        [
            ("Agnam Civol", "Agnam Civol"),
            ("Bokidiawé", "Ogo"),
            ("Dabia", "Agnam Civol"),
            ("Matam", ""),
            ("Nabadji Civol", "Ogo"),
            ("Nguidjilone", "Ogo"),
            ("Ogo", "Ogo"),
            ("Oréfondé", "Agnam Civol"),
            ("Ourossogui", ""),
            ("Thilogne", "Agnam Civol"),
        ],
    ),
    "Kanel": (
        "matam",
        "matam",
        [
            ("Aouré", "Orkadiéré"),
            ("Bokiladji", "Orkadiéré"),
            ("Dembancané", "Orkadiéré"),
            ("Hamady Hounaré", "Wouro Sidy"),
            ("Kanel", ""),
            ("Ndendory", "Wouro Sidy"),
            ("Odobéré", "Wouro Sidy"),
            ("Orkadiéré", "Orkadiéré"),
            ("Ouaoundé", "Orkadiéré"),
            ("Semmé", "Orkadiéré"),
            ("Sinthiou Bamambé Banadji", "Wouro Sidy"),
            ("Wouro Sidy", "Wouro Sidy"),
        ],
    ),
    "Bakel": (
        "tambacounda",
        "bakel",
        [
            ("Bakel", ""),
            ("Ballou", "Moudéry"),
            ("Bélé", "Bélé"),
            ("Diawara", "Moudéry"),
            ("Gabou", "Moudéry"),
            ("Gathiary", "Kéniéba"),
            ("Kidira", "Bélé"),
            ("Madina Foulbé", "Kéniéba"),
            ("Moudery", "Moudéry"),
            ("Sadatou", "Kéniéba"),
            ("Sinthiou Fissa", "Bélé"),
            ("Toumboura", "Kéniéba"),
        ],
    ),
}


def slug(name: str) -> str:
    import unicodedata

    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return "-".join("".join(c if c.isalnum() else " " for c in plain.lower()).split())


def load(apps, zone_code: str = "vfs") -> int:
    """Crée ou met à jour (jamais de suppression). Retourne le nombre de communes."""
    Region = apps.get_model("geo", "Region")
    Department = apps.get_model("geo", "Department")
    Commune = apps.get_model("geo", "Commune")
    AgroZone = apps.get_model("diagnostics", "AgroZone")
    zone = AgroZone.objects.filter(code=zone_code).first()
    regions = {
        code: Region.objects.update_or_create(code=code, defaults={"name": name})[0]
        for code, name in REGIONS.items()
    }
    count = 0
    for dep_name, (region, sector, communes) in DEPARTMENTS.items():
        dep = Department.objects.update_or_create(
            code=slug(dep_name), defaults={"name": dep_name, "region": regions[region]}
        )[0]
        for name, arrondissement in communes:
            code = f"{dep.code}--{slug(name)}"
            Commune.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "department": dep,
                    "arrondissement": arrondissement,
                    "sector": sector,
                    "agro_zone": zone,
                },
            )
            count += 1
    return count
