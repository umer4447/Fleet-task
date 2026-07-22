from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from fleet import models
from fleet.tests import factories


class OfficeSummaryTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()
        self.office = factories.make_office(name="Central")
        self.mechanic = factories.make_mechanic()

        self.v1 = factories.make_vehicle(self.office, license_plate="S-1", active=True)
        self.v2 = factories.make_vehicle(self.office, license_plate="S-2", active=True)
        # Inactive vehicle must NOT be counted.
        factories.make_vehicle(self.office, license_plate="S-3", active=False)

        # Within the last 365 days -> counts toward the cost window.
        factories.make_record(
            self.v1, self.mechanic,
            maintenance_date=self.today - timedelta(days=30), cost="100.00",
        )
        self.recent_date = self.today - timedelta(days=5)
        factories.make_record(
            self.v2, self.mechanic, maintenance_date=self.recent_date, cost="50.00",
        )
        # Older than 365 days -> excluded from the cost window, but still the office
        # has maintenance history.
        factories.make_record(
            self.v1, self.mechanic,
            maintenance_date=self.today - timedelta(days=400), cost="999.00",
        )

    def test_summary_values_and_query_count(self):
        with self.assertNumQueries(1):
            resp = self.client.get("/api/offices/summary/")
            row = resp.data[0]
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(row["active_vehicle_count"], 2)
        # 100 + 50 within the window; the 999 record is older than 365 days.
        self.assertEqual(float(row["maintenance_cost_last_year"]), 150.0)
        self.assertEqual(row["last_maintenance"], self.recent_date.isoformat())

    def test_office_without_vehicles_reports_zeroes(self):
        factories.make_office(name="Empty")
        resp = self.client.get("/api/offices/summary/")
        empty = next(r for r in resp.data if r["name"] == "Empty")
        self.assertEqual(empty["active_vehicle_count"], 0)
        self.assertEqual(float(empty["maintenance_cost_last_year"]), 0.0)
        self.assertIsNone(empty["last_maintenance"])


class MechanicWorkloadTests(APITestCase):
    def setUp(self):
        self.year = timezone.localdate().year
        self.office = factories.make_office()
        self.vehicle = factories.make_vehicle(self.office)
        self.busy = factories.make_mechanic(name="Busy", certification_number="C-BUSY")
        self.quiet = factories.make_mechanic(name="Quiet", certification_number="C-QUIET")

        from datetime import date
        for _ in range(3):
            factories.make_record(
                self.vehicle, self.busy, maintenance_date=date(self.year, 1, 1), cost="100.00"
            )
        factories.make_record(
            self.vehicle, self.quiet, maintenance_date=date(self.year, 2, 1), cost="10.00"
        )
        # Prior-year work must be excluded from the current-year counts.
        factories.make_record(
            self.vehicle, self.busy, maintenance_date=date(self.year - 1, 6, 1), cost="500.00"
        )

    def test_workload_counts_current_year_and_orders_busiest_first(self):
        resp = self.client.get("/api/mechanics/workload/")
        self.assertEqual(resp.status_code, 200)
        rows = {r["name"]: r for r in resp.data}
        self.assertEqual(rows["Busy"]["records_this_year"], 3)
        self.assertEqual(float(rows["Busy"]["cost_this_year"]), 300.0)
        self.assertEqual(rows["Quiet"]["records_this_year"], 1)
        # Busiest first.
        self.assertEqual(resp.data[0]["name"], "Busy")


class NeedingMaintenanceTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()
        self.office = factories.make_office()
        self.mechanic = factories.make_mechanic()

        self.never = factories.make_vehicle(self.office, license_plate="N-1", active=True)
        self.stale = factories.make_vehicle(self.office, license_plate="N-2", active=True)
        self.recent = factories.make_vehicle(self.office, license_plate="N-3", active=True)
        self.inactive = factories.make_vehicle(self.office, license_plate="N-4", active=False)

        factories.make_record(
            self.stale, self.mechanic, maintenance_date=self.today - timedelta(days=400)
        )
        factories.make_record(
            self.recent, self.mechanic, maintenance_date=self.today - timedelta(days=10)
        )
        factories.make_record(
            self.inactive, self.mechanic, maintenance_date=self.today - timedelta(days=800)
        )

    def test_returns_never_and_stale_only(self):
        resp = self.client.get("/api/vehicles/needing-maintenance/")
        ids = [row["id"] for row in resp.data]
        self.assertIn(self.never.id, ids)
        self.assertIn(self.stale.id, ids)
        self.assertNotIn(self.recent.id, ids)
        self.assertNotIn(self.inactive.id, ids)
        # Never-serviced (null last_maintenance_date) sorts first.
        self.assertEqual(resp.data[0]["id"], self.never.id)
        self.assertIsNone(resp.data[0]["last_maintenance_date"])
