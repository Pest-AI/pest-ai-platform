"""Chargement de la base de connaissances initiale (fichier JSON livré dans ``seeds/``).

Sans risque à relancer : un problème, une culture ou une zone déjà présents ne sont jamais
réécrits (les corrections des agronomes priment). Tout est créé « à valider » (D-24) et
journalisé comme « import initial ».
"""

import json
from pathlib import Path

from django.db import transaction

from apps.agriculture.models import Crop
from apps.diagnostics import services
from apps.diagnostics.models import (
    AgroZone,
    ControlProtocol,
    IssueCrop,
    IssueZoneContext,
    PlantHealthIssue,
    RevisionAction,
)

SEEDS = Path(__file__).parent / "seeds"
DEFAULT_SEED = SEEDS / "vfs_2026_11_30.json"

ISSUE_FIELDS = ("name_fr", "scientific_name", "issue_type", "description", "sources")
CROP_FIELDS = (
    "symptoms_leaves",
    "symptoms_stems",
    "symptoms_fruits",
    "symptoms_roots",
    "symptoms_plant",
    "distinguishing",
    "sensitive_stages",
    "photo_guidance",
)
ZONE_FIELDS = (
    "presence",
    "importance",
    "risk_seasons",
    "risk_months",
    "favorable_conditions",
    "field_notes",
)


@transaction.atomic
def load_seed(*, user=None, path: Path = DEFAULT_SEED) -> dict:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    comment = f"Base initiale {data.get('version', '')}".strip()
    crops = {c.code: c for c in Crop.objects.all()}
    zones = {z.code: z for z in AgroZone.objects.all()}
    counts = {"issues": 0, "crops": 0, "zones": 0, "protocols": 0}
    pending_look_alikes = []

    def make(model, fields):
        return services.create(
            model, user=user, data=fields, comment=comment, action=RevisionAction.IMPORTED
        )

    for item in data["issues"]:
        issue = PlantHealthIssue.objects.filter(code=item["code"]).first()
        if issue is None:
            issue = make(
                PlantHealthIssue,
                {"code": item["code"], **{f: item.get(f, "") for f in ISSUE_FIELDS}},
            )
            counts["issues"] += 1
        for entry in item["crops"]:
            crop = crops.get(entry["crop"])
            if crop is None:
                continue
            issue_crop = IssueCrop.objects.filter(issue=issue, crop=crop).first()
            new_crop = issue_crop is None
            if new_crop:
                issue_crop = make(
                    IssueCrop,
                    {"issue": issue, "crop": crop, **{f: entry.get(f, "") for f in CROP_FIELDS}},
                )
                counts["crops"] += 1
                if entry.get("look_alikes"):
                    pending_look_alikes.append((issue_crop, entry["look_alikes"]))
            for z in entry.get("zones", []):
                zone = zones.get(z["zone"])
                if (
                    zone
                    and not IssueZoneContext.objects.filter(
                        issue_crop=issue_crop, zone=zone
                    ).exists()
                ):
                    make(
                        IssueZoneContext,
                        {"issue_crop": issue_crop, "zone": zone, **{f: z[f] for f in ZONE_FIELDS}},
                    )
                    counts["zones"] += 1
            if new_crop:
                for p in entry.get("protocols", []):
                    fields = {k: v for k, v in p.items() if k != "zone"}
                    make(
                        ControlProtocol,
                        {
                            "issue_crop": issue_crop,
                            "zone": zones.get(p.get("zone") or ""),
                            **fields,
                        },
                    )
                    counts["protocols"] += 1

    by_code = {i.code: i.id for i in PlantHealthIssue.objects.all()}
    for issue_crop, codes in pending_look_alikes:
        ids = [by_code[c] for c in codes if c in by_code]
        if ids:
            issue_crop.look_alikes.set(ids)
    return counts
