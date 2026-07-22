from datetime import timedelta

from django.db import IntegrityError
from django.db.models import (
    Count,
    DecimalField,
    F,
    Max,
    OuterRef,
    Prefetch,
    Q,
    Subquery,
    Sum,
    Value,
)
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import serializers as drf_serializers
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException
from rest_framework.response import Response

from fleet import models, serializers
from fleet.filters.vehicle import VehicleFilterSet

_MONEY = DecimalField(max_digits=12, decimal_places=2)


class ConflictError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "This record is still referenced and cannot be deleted."
    default_code = "conflict"


class ProtectedDeleteMixin:
    """Translate a PROTECT-related IntegrityError on delete into a clean 409.

    Offices (referenced by vehicles) and mechanics (referenced by maintenance
    records) use ``on_delete=PROTECT``; without this, deleting one that still has
    dependents raises an unhandled ``ProtectedError`` (HTTP 500).
    """

    protected_delete_message = "This record is still referenced and cannot be deleted."

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise ConflictError(self.protected_delete_message)


class OfficeViewSet(ProtectedDeleteMixin, viewsets.ModelViewSet):
    queryset = models.Office.objects.all()
    serializer_class = serializers.OfficeSerializer
    protected_delete_message = (
        "Cannot delete an office that still has vehicles assigned to it."
    )

    @action(detail=False, pagination_class=None)
    def summary(self, request):
        """Spec #2 — every office with active vehicle count, 12-month maintenance
        cost, and the most recent maintenance date across its vehicles.

        Uses independent correlated subqueries rather than one combined
        ``annotate`` so the vehicle-to-record join does not multiply rows and
        corrupt the active-vehicle count. All work happens in the database.
        """
        one_year_ago = timezone.localdate() - timedelta(days=365)

        active_count = (
            models.Vehicle.objects.filter(office=OuterRef("pk"), active=True)
            .order_by()
            .values("office")
            .annotate(c=Count("*"))
            .values("c")
        )
        cost_window = (
            models.MaintenanceRecord.objects.filter(
                vehicle__office=OuterRef("pk"), maintenance_date__gte=one_year_ago
            )
            .order_by()
            .values("vehicle__office")
            .annotate(t=Sum("cost"))
            .values("t")
        )
        last_maintenance = (
            models.MaintenanceRecord.objects.filter(vehicle__office=OuterRef("pk"))
            .order_by("-maintenance_date")
            .values("maintenance_date")[:1]
        )

        queryset = models.Office.objects.annotate(
            active_vehicle_count=Coalesce(Subquery(active_count), 0),
            maintenance_cost_last_year=Coalesce(
                Subquery(cost_window, output_field=_MONEY), Value(0), output_field=_MONEY
            ),
            last_maintenance=Subquery(last_maintenance),
        ).order_by("name")

        serializer = serializers.OfficeSummarySerializer(queryset, many=True)
        return Response(serializer.data)


class MechanicViewSet(ProtectedDeleteMixin, viewsets.ModelViewSet):
    queryset = models.Mechanic.objects.all()
    serializer_class = serializers.MechanicSerializer
    protected_delete_message = (
        "Cannot delete a mechanic who still has maintenance records."
    )

    @action(detail=False, pagination_class=None)
    def workload(self, request):
        """Spec #7 — per-mechanic record count and total cost for the current
        calendar year, busiest first. A single reverse join means filtered
        ``Count`` + ``Sum`` in one annotate is correct here.
        """
        year = timezone.localdate().year
        queryset = models.Mechanic.objects.annotate(
            records_this_year=Count(
                "maintenance_records",
                filter=Q(maintenance_records__maintenance_date__year=year),
            ),
            cost_this_year=Coalesce(
                Sum(
                    "maintenance_records__cost",
                    filter=Q(maintenance_records__maintenance_date__year=year),
                ),
                Value(0),
                output_field=_MONEY,
            ),
        ).order_by("-records_this_year", "-cost_this_year", "name")

        serializer = serializers.MechanicWorkloadSerializer(queryset, many=True)
        return Response(serializer.data)


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = models.Vehicle.objects.all()
    serializer_class = serializers.VehicleSerializer
    filterset_class = VehicleFilterSet

    def get_queryset(self):
        queryset = super().get_queryset()

        if self.action == "retrieve":
            # Spec #4 — load office + all maintenance records (with mechanic) in a
            # constant number of queries regardless of how many records exist.
            return queryset.select_related("office").prefetch_related(
                Prefetch(
                    "maintenance_records",
                    queryset=models.MaintenanceRecord.objects.select_related(
                        "mechanic"
                    ).order_by("-maintenance_date", "-id"),
                )
            )
        if self.action == "list":
            # Relational search filters join the reverse relation; distinct() keeps
            # each vehicle to a single row.
            return queryset.select_related("office").distinct()
        return queryset.select_related("office")

    def get_serializer_class(self):
        if self.action == "retrieve":
            return serializers.VehicleDetailSerializer
        if self.action == "maintenance_history":
            return serializers.MaintenanceRecordNestedSerializer
        if self.action == "assign":
            return serializers.AssignVehicleSerializer
        if self.action == "needing_maintenance":
            return serializers.VehicleNeedingMaintenanceSerializer
        return serializers.VehicleSerializer

    def _save(self, serializer):
        # The conditional (active-only) plate uniqueness is validated in the
        # serializer, but keep the DB partial index as the source of truth and
        # translate a raced IntegrityError into a clean 400.
        try:
            serializer.save()
        except IntegrityError:
            raise drf_serializers.ValidationError(
                {"license_plate": "An active vehicle already uses this license plate."}
            )

    def perform_create(self, serializer):
        self._save(serializer)

    def perform_update(self, serializer):
        self._save(serializer)

    @action(detail=True, url_path="maintenance-history")
    def maintenance_history(self, request, pk=None):
        """Spec #5 — a single vehicle's maintenance history, newest to oldest.

        Paginated because a vehicle may have hundreds of records.
        """
        vehicle = self.get_object()
        records = vehicle.maintenance_records.select_related("mechanic").order_by(
            "-maintenance_date", "-id"
        )
        page = self.paginate_queryset(records)
        serializer = self.get_serializer(page, many=True)
        return self.get_paginated_response(serializer.data)

    @action(detail=True, methods=["post"])
    def assign(self, request, pk=None):
        """Spec #6 — move a vehicle to a different office (records only the new
        office assignment: a straight FK update, no history table)."""
        vehicle = self.get_object()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vehicle.office = serializer.validated_data["office"]
        vehicle.save(update_fields=["office"])
        return Response(serializers.VehicleSerializer(vehicle).data)

    @action(detail=False, url_path="needing-maintenance", pagination_class=None)
    def needing_maintenance(self, request):
        """Spec #8 — active vehicles that have never been serviced or whose last
        service was more than 365 days ago, oldest maintenance first (never-serviced
        vehicles sort first)."""
        threshold = timezone.localdate() - timedelta(days=365)
        queryset = (
            models.Vehicle.objects.filter(active=True)
            .select_related("office")
            .annotate(last_maintenance_date=Max("maintenance_records__maintenance_date"))
            .filter(
                Q(last_maintenance_date__isnull=True)
                | Q(last_maintenance_date__lt=threshold)
            )
            .order_by(F("last_maintenance_date").asc(nulls_first=True), "make", "model")
        )
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, url_path="check-duplicate", pagination_class=None)
    def check_duplicate(self, request):
        """Spec #9 — given a VIN and/or license plate, report which fields would
        conflict with an existing vehicle. VIN uniqueness is global; plate
        uniqueness applies only among active vehicles."""
        serializer = serializers.DuplicateCheckSerializer(data=request.query_params)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        exclude_id = data.get("exclude_id")

        conflicts = []
        vin = data.get("vin")
        if vin:
            vin_qs = models.Vehicle.objects.filter(vin=vin.strip().upper())
            if exclude_id:
                vin_qs = vin_qs.exclude(pk=exclude_id)
            if vin_qs.exists():
                conflicts.append("vin")

        plate = data.get("license_plate")
        if plate and models.Vehicle.objects.active_plate_conflict(plate, exclude_id):
            conflicts.append("license_plate")

        return Response({"conflicts": conflicts})


class MaintenanceRecordViewSet(viewsets.ModelViewSet):
    queryset = models.MaintenanceRecord.objects.select_related("vehicle", "mechanic")
    serializer_class = serializers.MaintenanceRecordSerializer
    filterset_fields = ["vehicle", "mechanic", "maintenance_type"]
