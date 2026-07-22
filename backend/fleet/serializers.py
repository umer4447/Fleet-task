from rest_framework import serializers

from . import models


class OfficeSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Office
        fields = ["id", "name", "city"]


class OfficeSummarySerializer(serializers.ModelSerializer):
    """Read-only office rows enriched with aggregated fleet/maintenance stats.

    The three computed fields are populated by queryset annotations in
    ``OfficeViewSet.summary`` (see views.py), never by per-row Python work.
    """

    active_vehicle_count = serializers.IntegerField(read_only=True)
    maintenance_cost_last_year = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    last_maintenance = serializers.DateField(read_only=True, allow_null=True)

    class Meta:
        model = models.Office
        fields = [
            "id",
            "name",
            "city",
            "active_vehicle_count",
            "maintenance_cost_last_year",
            "last_maintenance",
        ]


class MechanicSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Mechanic
        fields = ["id", "name", "certification_number", "active"]


class MechanicWorkloadSerializer(serializers.ModelSerializer):
    records_this_year = serializers.IntegerField(read_only=True)
    cost_this_year = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )

    class Meta:
        model = models.Mechanic
        fields = ["id", "name", "certification_number", "records_this_year", "cost_this_year"]


class VehicleSerializer(serializers.ModelSerializer):
    """Vehicle list / create / update representation.

    ``office`` is writable by primary key; ``office_name`` is a cheap read-only
    convenience (resolved via ``select_related`` in the viewset).
    """

    office_name = serializers.CharField(source="office.name", read_only=True)

    class Meta:
        model = models.Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "office",
            "office_name",
            "active",
        ]

    def validate_vin(self, value):
        return value.strip().upper()

    def validate(self, attrs):
        """Enforce the "no two active vehicles share a license plate" rule.

        DRF does not auto-validate ``UniqueConstraint``s that carry a ``condition``,
        so we check it here. The DB partial index remains the safety net (a raw
        ``IntegrityError`` is converted to a 400 in the viewset).
        """
        instance = self.instance
        active = attrs.get("active", getattr(instance, "active", True))
        plate = attrs.get(
            "license_plate", getattr(instance, "license_plate", None)
        )

        if active and plate is not None:
            exclude_pk = instance.pk if instance is not None else None
            if models.Vehicle.objects.active_plate_conflict(plate, exclude_pk):
                raise serializers.ValidationError(
                    {"license_plate": "An active vehicle already uses this license plate."}
                )
        return attrs


class MaintenanceRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.MaintenanceRecord
        fields = [
            "id",
            "vehicle",
            "mechanic",
            "maintenance_date",
            "maintenance_type",
            "cost",
            "notes",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def validate_cost(self, value):
        if value < 0:
            raise serializers.ValidationError("Cost cannot be negative.")
        return value


class MaintenanceRecordNestedSerializer(serializers.ModelSerializer):
    """Maintenance record as embedded inside a vehicle detail / history payload.

    Drops the redundant ``vehicle`` field and nests full mechanic info.
    """

    mechanic = MechanicSerializer(read_only=True)

    class Meta:
        model = models.MaintenanceRecord
        fields = [
            "id",
            "maintenance_date",
            "maintenance_type",
            "cost",
            "notes",
            "mechanic",
        ]


class VehicleDetailSerializer(serializers.ModelSerializer):
    office = OfficeSerializer(read_only=True)
    maintenance_records = MaintenanceRecordNestedSerializer(many=True, read_only=True)

    class Meta:
        model = models.Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "active",
            "office",
            "maintenance_records",
        ]


class VehicleNeedingMaintenanceSerializer(serializers.ModelSerializer):
    """Vehicle rows for the "needing maintenance" report (spec item #8).

    ``last_maintenance_date`` comes from a ``Max`` annotation and is ``None`` for
    vehicles that have never been serviced.
    """

    office_name = serializers.CharField(source="office.name", read_only=True)
    last_maintenance_date = serializers.DateField(read_only=True, allow_null=True)

    class Meta:
        model = models.Vehicle
        fields = [
            "id",
            "vin",
            "license_plate",
            "make",
            "model",
            "year",
            "office",
            "office_name",
            "active",
            "last_maintenance_date",
        ]


class AssignVehicleSerializer(serializers.Serializer):
    office = serializers.PrimaryKeyRelatedField(queryset=models.Office.objects.all())


class DuplicateCheckSerializer(serializers.Serializer):
    vin = serializers.CharField(required=False)
    license_plate = serializers.CharField(required=False)
    exclude_id = serializers.IntegerField(required=False)

    def validate(self, attrs):
        if not attrs.get("vin") and not attrs.get("license_plate"):
            raise serializers.ValidationError(
                "Provide at least one of 'vin' or 'license_plate'."
            )
        return attrs
