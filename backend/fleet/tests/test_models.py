from decimal import Decimal

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.test import TestCase

from fleet import models
from fleet.tests import factories


class VehicleConstraintTests(TestCase):
    def setUp(self):
        self.office = factories.make_office()

    def test_vin_must_be_unique(self):
        factories.make_vehicle(self.office, vin="SAMEVIN0000000001", license_plate="AAA-1")
        with transaction.atomic(), self.assertRaises(IntegrityError):
            factories.make_vehicle(
                self.office, vin="SAMEVIN0000000001", license_plate="AAA-2"
            )

    def test_two_active_vehicles_cannot_share_plate(self):
        factories.make_vehicle(self.office, license_plate="DUP-1", active=True)
        with transaction.atomic(), self.assertRaises(IntegrityError):
            factories.make_vehicle(self.office, license_plate="DUP-1", active=True)

    def test_inactive_vehicle_may_reuse_active_plate(self):
        factories.make_vehicle(self.office, license_plate="SHARE-1", active=True)
        # An inactive vehicle with the same plate is allowed by the partial index.
        vehicle = factories.make_vehicle(
            self.office, license_plate="SHARE-1", active=False
        )
        self.assertIsNotNone(vehicle.pk)


class MaintenanceRecordTests(TestCase):
    def setUp(self):
        self.office = factories.make_office()
        self.vehicle = factories.make_vehicle(self.office)
        self.mechanic = factories.make_mechanic()

    def test_negative_cost_rejected_by_full_clean(self):
        record = models.MaintenanceRecord(
            vehicle=self.vehicle,
            mechanic=self.mechanic,
            maintenance_date="2024-01-01",
            cost=Decimal("-5.00"),
        )
        with self.assertRaises(ValidationError):
            record.full_clean()
