from datetime import date, timedelta

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from fleet import models
from fleet.tests import factories


class VehicleDetailPerformanceTests(APITestCase):
    def setUp(self):
        self.office = factories.make_office()
        self.mechanic = factories.make_mechanic()
        self.light = factories.make_vehicle(self.office, license_plate="L-1")
        self.heavy = factories.make_vehicle(self.office, license_plate="H-1")
        records = [
            models.MaintenanceRecord(
                vehicle=self.heavy,
                mechanic=self.mechanic,
                maintenance_date=date(2024, 1, 1) + timedelta(days=i),
                cost="10.00",
            )
            for i in range(150)
        ]
        models.MaintenanceRecord.objects.bulk_create(records)

    def test_detail_query_count_is_constant(self):
        # A vehicle with 150 records must take the same number of queries as one
        # with zero records -> proves no N+1.
        with self.assertNumQueries(2):
            self.client.get(f"/api/vehicles/{self.light.id}/")
        with self.assertNumQueries(2):
            resp = self.client.get(f"/api/vehicles/{self.heavy.id}/")
        self.assertEqual(len(resp.data["maintenance_records"]), 150)
        self.assertEqual(resp.data["office"]["name"], self.office.name)
        self.assertIn("mechanic", resp.data["maintenance_records"][0])


class MaintenanceHistoryTests(APITestCase):
    def setUp(self):
        self.office = factories.make_office()
        self.mechanic = factories.make_mechanic()
        self.vehicle = factories.make_vehicle(self.office)
        self.old = factories.make_record(
            self.vehicle, self.mechanic, maintenance_date=date(2023, 1, 1)
        )
        self.new = factories.make_record(
            self.vehicle, self.mechanic, maintenance_date=date(2024, 6, 1)
        )

    def test_history_ordered_newest_first(self):
        resp = self.client.get(f"/api/vehicles/{self.vehicle.id}/maintenance-history/")
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        dates = [row["maintenance_date"] for row in resp.data["results"]]
        self.assertEqual(dates, ["2024-06-01", "2023-01-01"])


class AssignVehicleTests(APITestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user("tester", password="pw")
        self.origin = factories.make_office(name="Origin")
        self.dest = factories.make_office(name="Dest")
        self.vehicle = factories.make_vehicle(self.origin)

    def test_assign_requires_auth(self):
        resp = self.client.post(
            f"/api/vehicles/{self.vehicle.id}/assign/", {"office": self.dest.id}
        )
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_assign_moves_vehicle(self):
        self.client.force_authenticate(self.user)
        resp = self.client.post(
            f"/api/vehicles/{self.vehicle.id}/assign/", {"office": self.dest.id}
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.vehicle.refresh_from_db()
        self.assertEqual(self.vehicle.office_id, self.dest.id)

    def test_assign_invalid_office_returns_400(self):
        self.client.force_authenticate(self.user)
        resp = self.client.post(
            f"/api/vehicles/{self.vehicle.id}/assign/", {"office": 999999}
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class DuplicateCheckTests(APITestCase):
    def setUp(self):
        self.office = factories.make_office()
        self.existing = factories.make_vehicle(
            self.office, vin="EXISTINGVIN000001", license_plate="DUP-1", active=True
        )
        factories.make_vehicle(
            self.office, vin="INACTIVEVIN000001", license_plate="OLD-1", active=False
        )

    def test_both_fields_conflict(self):
        resp = self.client.get(
            "/api/vehicles/check-duplicate/",
            {"vin": "EXISTINGVIN000001", "license_plate": "DUP-1"},
        )
        self.assertEqual(sorted(resp.data["conflicts"]), ["license_plate", "vin"])

    def test_no_conflict(self):
        resp = self.client.get(
            "/api/vehicles/check-duplicate/",
            {"vin": "FREEVIN0000000001", "license_plate": "FREE-1"},
        )
        self.assertEqual(resp.data["conflicts"], [])

    def test_plate_conflict_only_counts_active(self):
        # OLD-1 belongs to an inactive vehicle -> not a conflict.
        resp = self.client.get(
            "/api/vehicles/check-duplicate/", {"license_plate": "OLD-1"}
        )
        self.assertEqual(resp.data["conflicts"], [])

    def test_vin_normalized_before_comparison(self):
        resp = self.client.get(
            "/api/vehicles/check-duplicate/", {"vin": " existingvin000001 "}
        )
        self.assertEqual(resp.data["conflicts"], ["vin"])

    def test_exclude_id_ignores_self(self):
        resp = self.client.get(
            "/api/vehicles/check-duplicate/",
            {"vin": "EXISTINGVIN000001", "exclude_id": self.existing.id},
        )
        self.assertEqual(resp.data["conflicts"], [])

    def test_requires_at_least_one_field(self):
        resp = self.client.get("/api/vehicles/check-duplicate/")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
