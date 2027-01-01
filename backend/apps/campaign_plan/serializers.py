from rest_framework import serializers


class PlanRefSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()


class PlanParcelSerializer(serializers.Serializer):
    id = serializers.CharField()
    agroid = serializers.CharField(allow_null=True)
    local_name = serializers.CharField()


class PlanTaskSerializer(serializers.Serializer):
    id = serializers.CharField()
    kind = serializers.CharField()
    role = serializers.CharField()
    stage = serializers.CharField()
    stage_label = serializers.CharField()
    title = serializers.CharField()
    detail = serializers.CharField()
    starts_on = serializers.DateField()
    due_on = serializers.DateField()
    status = serializers.CharField()
    late = serializers.BooleanField(help_text="Échéance passée et pas encore faite.")
    target = serializers.IntegerField(allow_null=True)
    achieved = serializers.IntegerField()
    group = serializers.CharField()
    village = serializers.CharField(help_text="Village du producteur, sinon commune ; vide.")
    parcel = PlanParcelSerializer(allow_null=True)
    producer = PlanRefSerializer(allow_null=True)


class PlanStageSerializer(serializers.Serializer):
    code = serializers.CharField()
    label = serializers.CharField()
    index = serializers.IntegerField(help_text="Rang de l'étape, de 1 à 7.")
    day = serializers.IntegerField(help_text="Jour dans l'étape (1 le jour d'entrée).")
    planned_days = serializers.IntegerField(allow_null=True)


class PlanCampaignSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField()
    stage = PlanStageSerializer(allow_null=True)


class PlanWeekSerializer(serializers.Serializer):
    done = serializers.IntegerField()
    total = serializers.IntegerField()


class MyPlanSerializer(serializers.Serializer):
    campaign = PlanCampaignSerializer(allow_null=True)
    week = PlanWeekSerializer()
    tasks = PlanTaskSerializer(many=True)
