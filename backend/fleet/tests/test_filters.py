from datetime import date

from rest_framework.test import APITestCase

from fleet.tests import factories


class VehicleFilterTests(APITestCase):
    def setUp(self):
        self.office_a = factories.make_office(name="Office A")
        self.office_b = factories.make_office(name="Office B")
        self.mech = factories.make_mechanic(certification_number="CERT-ABC")
        self.other_mech = factories.make_mechanic(
            name="Other", certification_number="CERT-XYZ"
        )

        self.toyota = factories.make_vehicle(
            self.office_a, license_plate="F-1", make="Toyota", model="Corolla", active=True
        )
        self.ford = factories.make_vehicle(
            self.office_b, license_plate="F-2", make="Ford", model="Focus", active=True
        )
        self.inactive = factories.make_vehicle(
            self.office_a, license_plate="F-3", make="Toyota", model="Camry", active=False
        )

        # Two records for the Toyota so a relational filter could duplicate rows.
        factories.make_record(self.toyota, self.mech, maintenance_date=date(2024, 3, 1))
        factories.make_record(self.toyota, self.mech, maintenance_date=date(2024, 4, 1))
        factories.make_record(self.ford, self.other_mech, maintenance_date=date(2024, 1, 1))

    def _ids(self, resp):
        return {row["id"] for row in resp.data["results"]}

    def test_filter_by_office(self):
        resp = self.client.get("/api/vehicles/", {"office": self.office_b.id})
        self.assertEqual(self._ids(resp), {self.ford.id})

    def test_filter_by_active(self):
        resp = self.client.get("/api/vehicles/", {"active": "false"})
        self.assertEqual(self._ids(resp), {self.inactive.id})

    def test_filter_by_make_icontains(self):
        resp = self.client.get("/api/vehicles/", {"make": "toy"})
        self.assertEqual(self._ids(resp), {self.toyota.id, self.inactive.id})

    def test_filter_by_mechanic_certification(self):
        resp = self.client.get(
            "/api/vehicles/", {"mechanic_certification_number": "CERT-ABC"}
        )
        # Toyota has two matching records but must appear once (distinct).
        self.assertEqual(resp.data["count"], 1)
        self.assertEqual(self._ids(resp), {self.toyota.id})

    def test_filter_by_maintenance_date_range(self):
        resp = self.client.get(
            "/api/vehicles/",
            {"maintenance_after": "2024-02-01", "maintenance_before": "2024-12-31"},
        )
        self.assertEqual(self._ids(resp), {self.toyota.id})

    def test_combined_filters(self):
        resp = self.client.get(
            "/api/vehicles/", {"make": "Toyota", "active": "true", "office": self.office_a.id}
        )
        self.assertEqual(self._ids(resp), {self.toyota.id})
