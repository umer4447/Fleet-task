from decimal import Decimal

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Office(models.Model):
    name = models.CharField(max_length=255)
    city = models.CharField(max_length=255)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.city})"


class VehicleManager(models.Manager):
    def active_plate_conflict(self, license_plate, exclude_pk=None):
        """Whether another *active* vehicle already uses ``license_plate``.

        Single source of truth for the active-plate uniqueness rule, shared by the
        serializer validation and the duplicate-check endpoint.
        """
        queryset = self.filter(active=True, license_plate=license_plate)
        if exclude_pk is not None:
            queryset = queryset.exclude(pk=exclude_pk)
        return queryset.exists()


class Vehicle(models.Model):
    objects = VehicleManager()

    vin = models.CharField("VIN", max_length=17, unique=True)
    license_plate = models.CharField(max_length=20)
    make = models.CharField(max_length=100)
    model = models.CharField(max_length=100)
    year = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1900), MaxValueValidator(2100)]
    )
    office = models.ForeignKey(
        Office, on_delete=models.PROTECT, related_name="vehicles"
    )
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["make", "model", "vin"]
        constraints = [
            # A license plate cannot be shared by two *active* vehicles. Inactive
            # (retired/sold) vehicles may keep a plate that a new active vehicle reuses.
            models.UniqueConstraint(
                fields=["license_plate"],
                condition=models.Q(active=True),
                name="unique_active_license_plate",
            ),
        ]
        indexes = [
            models.Index(fields=["office", "active"]),
            models.Index(fields=["make"]),
            models.Index(fields=["model"]),
        ]

    def __str__(self) -> str:  # pragma: no cover - simple repr
        return f"{self.make} {self.model} ({self.vin})"


class Mechanic(models.Model):
    name = models.CharField(max_length=255)
    certification_number = models.CharField(max_length=100, unique=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:  # pragma: no cover - simple repr
        return f"{self.name} ({self.certification_number})"


class MaintenanceRecord(models.Model):
    class MaintenanceType(models.TextChoices):
        ROUTINE = "routine", "Routine"
        OIL_CHANGE = "oil_change", "Oil Change"
        TIRE = "tire", "Tire"
        BRAKES = "brakes", "Brakes"
        INSPECTION = "inspection", "Inspection"
        REPAIR = "repair", "Repair"

    vehicle = models.ForeignKey(
        Vehicle, on_delete=models.CASCADE, related_name="maintenance_records"
    )
    mechanic = models.ForeignKey(
        Mechanic, on_delete=models.PROTECT, related_name="maintenance_records"
    )
    maintenance_date = models.DateField()
    maintenance_type = models.CharField(
        max_length=32, choices=MaintenanceType.choices, default=MaintenanceType.ROUTINE
    )
    cost = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-maintenance_date", "-id"]
        indexes = [
            models.Index(fields=["vehicle", "-maintenance_date"]),
            models.Index(fields=["mechanic", "maintenance_date"]),
            models.Index(fields=["maintenance_date"]),
        ]

    def __str__(self) -> str:  # pragma: no cover - simple repr
        return f"{self.vehicle} - {self.maintenance_type} on {self.maintenance_date}"
